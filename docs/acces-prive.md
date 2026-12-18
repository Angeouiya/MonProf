# Connexion des administrateurs

Partager [competence.ci/admin](https://competence.ci/admin) avec les administrateurs. Le navigateur ouvre le formulaire sur le domaine www. Chaque personne saisit son email et son mot de passe, y compris sur téléphone. Aucun fichier ni clé à entrer. Si un autre espace est ouvert, le navigateur propose de le fermer ou d’utiliser une fenêtre privée.

L’adresse est absente des menus publics et le formulaire est exclu de l’indexation. L’adresse est facile à deviner. Toute personne peut afficher le formulaire. Les données exigent toujours une session administrateur valide, un compte actif et les permissions correspondantes.

## Fonctionnement sur Cloudflare

Seule la navigation vers le formulaire peut obtenir un cookie d’entrée signé sans clé. Si le navigateur contient à la fois un cookie d’entrée et une session, le site vérifie le rôle avant d’ouvrir le formulaire. Pour un client ou un professeur, le site efface uniquement le cookie d’entrée et attend la confirmation avant toute déconnexion. Le cookie est réservé à l’hôte, valable douze heures au plus et effacé à la déconnexion. Il ne prouve aucune identité. Les requêtes de préchargement et les appels aux API privées ne le créent pas. Les autres pages et API d’administration restent masquées sans session et cookie d’entrée. Après un changement de mot de passe, la session est révoquée et le formulaire permet une nouvelle authentification.

## Compatibilité avec les anciens liens

Les anciens liens avec un fragment sur `/acces-prive` restent compatibles. Le navigateur retire le fragment avant d’échanger la clé par POST sur le même hôte. Ne jamais mettre de clé dans le chemin, une chaîne de requête, le dépôt ou les journaux.

La signature nécessite toujours les secrets Cloudflare `NEXTAUTH_SECRET` et `ADMIN_ENTRY_SHA256`. Ce dernier contient le SHA-256 hexadécimal du texte de l’ancienne clé de 64 caractères, sans saut de ligne. Changer cette empreinte invalide les anciens liens et les cookies précédents. Le lien court continue de fonctionner avec une configuration valide. Vérifier la version candidate avant toute publication.

## Vérification

Lancer `node scripts/verify-auth-compatibility.mjs` et `node scripts/verify-auth-production-smoke.mjs`. Le second contrôle vérifie les deux domaines sans écrire dans les comptes. Les essais complets utilisent exclusivement des comptes de test. Les scénarios de panne de la base et les mots de passe fictifs de `scripts/lib/auth-local-qa.mjs` sont réservés à PostgreSQL local.
