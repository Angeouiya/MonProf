"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, LoaderCircle } from "lucide-react";
import { buildSubscriptionPayload, ensureCurrentPushSubscription } from "@/lib/web-push-client";

const PUSH_PROMPT_DISMISSED_KEY = "competence:push-prompt-dismissed-on-device:v1";
const PUSH_AUTOMATIC_TEST_ENDPOINT_KEY = "competence_push_automatic_test_endpoint_v10";
const NOTIFICATION_STATE_RECHECK_MS = 60_000;
const PUSH_SUBSCRIPTION_RECHECK_MS = 6 * 60 * 60_000;

export function WebPushRealtime({ initialNotificationCount = 0 }: { initialNotificationCount?: number }) {
  const router = useRouter();
  const knownCount = useRef(initialNotificationCount);
  const checking = useRef(false);
  const lastStateCheckAt = useRef(0);
  const [permissionPromptOpen, setPermissionPromptOpen] = useState(false);
  const [permissionSaving, setPermissionSaving] = useState(false);
  const [permissionError, setPermissionError] = useState("");

  useEffect(() => {
    knownCount.current = initialNotificationCount;
  }, [initialNotificationCount]);

  const refreshState = useCallback(async (force = false) => {
    if (checking.current || document.visibilityState !== "visible") return;
    if (!force && Date.now() - lastStateCheckAt.current < NOTIFICATION_STATE_RECHECK_MS) return;
    checking.current = true;
    lastStateCheckAt.current = Date.now();
    try {
      const response = await fetch("/api/push/state", { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) {
        lastStateCheckAt.current = 0;
        return;
      }
      const data = await response.json() as { notificationCount?: number };
      const nextCount = Number(data.notificationCount ?? 0);
      if (force || nextCount !== knownCount.current) {
        knownCount.current = nextCount;
        window.dispatchEvent(new CustomEvent("competence:notification-count", { detail: { count: nextCount } }));
        router.refresh();
      }
    } catch {
      // A transient network error should not suppress the next check.
      lastStateCheckAt.current = 0;
    } finally {
      checking.current = false;
    }
  }, [router]);

  const synchronizePushSubscription = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("Notification" in window) || !("PushManager" in window)) {
      throw new Error("Ce navigateur ne prend pas en charge les notifications push Compétence.");
    }
    await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    const stateResponse = await fetch("/api/push/subscriptions", { cache: "no-store", credentials: "same-origin" });
    const state = await stateResponse.json().catch(() => null);
    if (!stateResponse.ok) throw new Error(state?.error || "Vérification de l'appareil impossible.");
    if (!state?.configured || !state?.publicKey) throw new Error("Le service push Compétence n'est pas configuré.");
    if (Notification.permission !== "granted") return null;

    const registration = await navigator.serviceWorker.ready;
    const subscription = await ensureCurrentPushSubscription(registration, state.publicKey);
    const syncResponse = await fetch("/api/push/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(buildSubscriptionPayload(subscription)),
    });
    if (!syncResponse.ok) {
      const result = await syncResponse.json().catch(() => null);
      throw new Error(result?.error || "Synchronisation push impossible.");
    }
    return subscription.endpoint;
  }, []);

  const sendAutomaticDeviceTest = useCallback(async (endpoint: string) => {
    if (window.localStorage.getItem(PUSH_AUTOMATIC_TEST_ENDPOINT_KEY) === endpoint) return;
    const response = await fetch("/api/push/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ reason: "automatic_device_registration" }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) {
      throw new Error(result?.error || result?.message || "Le fournisseur push n'a pas accepté le test de cet appareil.");
    }
    window.localStorage.setItem(PUSH_AUTOMATIC_TEST_ENDPOINT_KEY, endpoint);
  }, []);

  const enableAndTestPush = useCallback(async () => {
    setPermissionSaving(true);
    setPermissionError("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error(permission === "denied"
          ? "Les notifications sont bloquées. Autorisez-les depuis le cadenas du navigateur, puis réessayez."
          : "L'autorisation est nécessaire pour recevoir les notifications Compétence.");
      }

      const endpoint = await synchronizePushSubscription();
      if (!endpoint) throw new Error("L'autorisation des notifications n'a pas été enregistrée.");
      const response = await fetch("/api/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ reason: "activation_immediate" }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) {
        throw new Error(result?.error || result?.message || "Le test de notification n'a pas pu être envoyé.");
      }

      window.localStorage.setItem(PUSH_AUTOMATIC_TEST_ENDPOINT_KEY, endpoint);
      window.localStorage.removeItem(PUSH_PROMPT_DISMISSED_KEY);
      setPermissionPromptOpen(false);
      window.dispatchEvent(new CustomEvent("competence:push-enabled"));
    } catch (error) {
      setPermissionError(error instanceof Error ? error.message : "Activation impossible sur cet appareil.");
      setPermissionPromptOpen(true);
    } finally {
      setPermissionSaving(false);
    }
  }, [synchronizePushSubscription]);

  const dismissPermissionPrompt = useCallback(() => {
    window.localStorage.setItem(PUSH_PROMPT_DISMISSED_KEY, "1");
    setPermissionPromptOpen(false);
    setPermissionError("");
  }, []);

  useEffect(() => {
    let cancelled = false;
    let synchronizing = false;
    let lastSubscriptionCheckAt = 0;
    let lastSynchronizedEndpoint: string | null = null;
    const synchronize = async (force = false) => {
      if (synchronizing || (!force && Date.now() - lastSubscriptionCheckAt < PUSH_SUBSCRIPTION_RECHECK_MS)) return;
      synchronizing = true;
      lastSubscriptionCheckAt = Date.now();
      try {
        const endpoint = await synchronizePushSubscription();
        if (cancelled) return;
        if (endpoint) {
          lastSynchronizedEndpoint = endpoint;
          await sendAutomaticDeviceTest(endpoint);
          if (cancelled) return;
          setPermissionError("");
          setPermissionPromptOpen(false);
          return;
        }

        if (window.localStorage.getItem(PUSH_PROMPT_DISMISSED_KEY) === "1") return;
        if ("Notification" in window && Notification.permission === "denied") {
          setPermissionError("Les notifications sont bloquées sur cet appareil. Ouvrez le cadenas du navigateur, choisissez Notifications, puis Autoriser.");
        }
        setPermissionPromptOpen(true);
      } catch (error) {
        // Retry a failed registration on a later focus, without a focus storm.
        lastSubscriptionCheckAt = Date.now() - PUSH_SUBSCRIPTION_RECHECK_MS + NOTIFICATION_STATE_RECHECK_MS;
        if (cancelled) return;
        if (window.localStorage.getItem(PUSH_PROMPT_DISMISSED_KEY) === "1") return;
        setPermissionError(error instanceof Error ? error.message : "Cet appareil n'a pas pu être enregistré.");
        setPermissionPromptOpen(true);
      } finally {
        synchronizing = false;
      }
    };
    void synchronize(true);

    if (!("serviceWorker" in navigator)) {
      return () => { cancelled = true; };
    }

    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "COMPETENCE_PUSH_RECEIVED") void refreshState(true);
    };
    const onResume = async () => {
      if (cancelled || document.visibilityState !== "visible") return;
      void refreshState(false);
      // A rotated or removed browser endpoint must be repaired immediately,
      // even when the normal server-side heartbeat is throttled.
      if (lastSynchronizedEndpoint && "Notification" in window && Notification.permission === "granted") {
        try {
          const registration = await navigator.serviceWorker.ready;
          const current = await registration.pushManager.getSubscription();
          if (current?.endpoint !== lastSynchronizedEndpoint) {
            void synchronize(true);
            return;
          }
        } catch {
          void synchronize(true);
          return;
        }
      }
      void synchronize();
    };
    const onFocus = () => { void onResume(); };
    const onVisibility = () => {
      if (document.visibilityState === "visible") void onResume();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener("message", onMessage);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refreshState, sendAutomaticDeviceTest, synchronizePushSubscription]);

  if (!permissionPromptOpen) return null;

  return (
    <aside data-push-invite aria-label="Notifications de cet appareil">
      <BellRing size={20} aria-hidden="true" />
      <div>
        <strong>Recevoir les alertes sur cet appareil</strong>
        {permissionError && <p role="alert">{permissionError}</p>}
      </div>
      <div>
        <button type="button" onClick={dismissPermissionPrompt} disabled={permissionSaving}>Plus tard</button>
        <button type="button" disabled={permissionSaving} onClick={() => void enableAndTestPush()}>
          {permissionSaving && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
          {permissionSaving ? "Activation…" : "Activer les alertes"}
        </button>
      </div>
    </aside>
  );
}
