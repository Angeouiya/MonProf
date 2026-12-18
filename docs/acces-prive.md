# Accès privé

Les liens publics ouvrent uniquement les espaces client et professeur. Le formulaire d’administration est accessible avec le lien privé fourni au responsable, dans un navigateur déconnecté des autres espaces. L’email du compte actif, son mot de passe et les permissions restent obligatoires.

Le lien utilise le chemin `/acces-prive` sur l’hôte canonique et une clé dans le fragment. La page retire le fragment avant d’échanger la clé par POST sur le même hôte. Le serveur délivre un cookie signé, réservé à cet hôte, pour douze heures au maximum. Le bouton de déconnexion efface le cookie. Après un changement de mot de passe, la session est révoquée et le formulaire permet une nouvelle authentification sur le même appareil.

## Ouvrir une adresse enregistrée

L’adresse du formulaire seule ne donne aucun accès. Si le navigateur ne dispose plus de l’autorisation d’entrée, il affiche un écran neutre. Rouvrir le lien complet d’origine ou choisir le fichier HTML privé sur cet écran. Le navigateur lit ce fichier sur place sans l’exécuter et vérifie la clé par le parcours habituel. Sans clé valide, le formulaire et les données restent inaccessibles. Aucun lien vers cet écran ne figure dans les espaces publics.

## Remplacement du lien

Générer 32 octets aléatoires avec un générateur cryptographique et encoder les octets en 64 caractères hexadécimaux minuscules. Conserver la clé dans un gestionnaire de mots de passe. Le lien se termine par `#` suivi de cette clé. Ne jamais mettre la clé dans le chemin, une chaîne de requête, le dépôt ou les journaux.

Définir le secret Cloudflare `ADMIN_ENTRY_SHA256` avec le SHA-256 en hexadécimal du **texte de 64 caractères**, sans saut de ligne. Vérifier le nouvel accès sur la version candidate avant de la publier. Le changement d’empreinte invalide le lien précédent et les cookies d’entrée précédents. Sans cette configuration, l’accès reste fermé.

## Vérification

Lancer `node scripts/verify-auth-compatibility.mjs` et `node scripts/verify-auth-production-smoke.mjs`. Le second contrôle vérifie les deux domaines sans écrire dans les comptes. Les essais complets utilisent exclusivement des comptes de test. Les scénarios de panne de la base et les mots de passe fictifs de `scripts/lib/auth-local-qa.mjs` sont réservés à PostgreSQL local.
