# KÖDÖRÖ MUSIC · Mobile M1 (développement local)
Expo SDK 58 / React Native 0.88.2. Catalogue public, scènes CF/CI, recherche, artistes, détails, extraits autorisés (30 secondes maximum), thèmes clair/sombre. Aucun enregistrement, export de musique ni paiement.
Le catalogue de production et l'authentification native ne sont PAS activés. Les achats privés et le Mobile Money ne sont pas simulés dans l'application.

## Android (USB ou émulateur)
1. Démarrer PostgreSQL, le simulateur API local et le Web à `127.0.0.1:3001`, avec les mêmes options Web que précédemment.
2. Connecter Android (débogage USB activé) ou démarrer l'émulateur. Vérifier `adb devices`. Si plusieurs appareils sont connectés, sélectionner un appareil via `adb -s ID`.
3. Exécuter `adb reverse tcp:3001 tcp:3001` et `adb reverse tcp:8081 tcp:8081`. Ces redirections USB évitent d'exposer le serveur de test sur le réseau.
4. Depuis la racine : `pnpm --filter @kodoro/mobile install --no-frozen-lockfile`.
5. `pnpm --filter @kodoro/mobile check-types` puis `pnpm --filter @kodoro/mobile test`.
6. `pnpm --filter @kodoro/mobile android` (Expo Go compatible SDK 58, ou client local compatible).
7. Vérifier le catalogue et un extrait autorisé déjà présent dans PostgreSQL. Si aucun catalogue public n'est disponible, l'interface indique honnêtement le problème.

Sur iOS, le simulateur local peut utiliser le loopback ; aucun appareil iOS physique distant ni build Store ne sont configurés à M1.
Ne jamais publier ce prototype sur Google Play : le service public mobile HTTPS, l'authentification, les droits d'écoute et la conformité des achats restent à terminer.
Référence : https://docs.expo.dev/versions/v58.0.0/sdk/audio/

## M2 — Connexion auditeur et lecture privée (QA locale)
L'onglet Bibliothèque utilise directement les routes protégées de NestJS sur le loopback 4000 en mode développement Android/iOS uniquement. Ajouter `adb reverse tcp:4000 tcp:4000` aux redirections M1. Le numéro fictif unique est +99900000000001, avec les deux consentements de test. Le code OTP est affiché uniquement dans le terminal serveur local. Aucun SMS envoyé.
La session bearer ne reste qu'en mémoire de l'application, sans stockage persistant ; elle est vérifiée côté serveur, révocable et expirante. La liste des achats provient du compte authentifié. Seuls les achats simulés autorisés peuvent ouvrir les pistes ; l'audio est lu via requête authentifiée après contrôle HEAD, sans export ni téléchargement demandé. Ce n'est pas un DRM : la protection absolue contre la copie n'est pas garantie.
L'accès réel, les SMS réels, le paiement, la politique de confidentialité officielle et l'API mobile HTTPS restent hors périmètre. Ne pas exposer le simulateur ni publier ce prototype sur les stores.
