# Contrôle sonore automatique (développement local)

Le catalogue officiel utilise un moteur distinct : un nouveau dépôt audio privé
en brouillon, sans rapport pour sa version actuelle, est détecté automatiquement.
La page d’administration actualise le rapport toutes les cinq secondes tant qu’un
titre est en attente. Un verdict non conforme bloque toujours la soumission.
Chaque motif est accompagné de sa gravité et d’une recommandation de correction.
Les critères sont affichés avant le dépôt sur le catalogue officiel et dans l’espace artiste ; les exigences renforcées du catalogue officiel sont distinguées du contrôle technique initial.

Pré-requis : PostgreSQL Docker local, migrations jusqu’à P16, Python 3 et image
`kodoro/audio-worker:dev`. Construire l’image une seule fois (ou après une
modification du Dockerfile) :

```sh
docker build -t kodoro/audio-worker:dev infrastructure/audio-worker
```

Démarrage habituel du serveur local :

```sh
KODORO_LOCAL_STAFF=1 KODORO_LOCAL_WEB_PORT=3001 node apps/api/scripts/local-otp-simulator.cjs --start
```

Le simulateur lance le worker automatiquement. Il n’est pas démarré par une
requête HTTP, ni en production. Aucun secret API/OTP/URL de base n’est transmis.
Les analyses se poursuivent en arrière-plan même lorsque le catalogue est fermé,
tant que le serveur local tourne. Ctrl+C arrête le serveur et demande au moteur
de terminer son travail en cours sans prendre de nouveau fichier.

Le worker lit uniquement la base `kodoro_music_dev` dans le conteneur local,
vérifie les droits et migrations, et utilise des conteneurs FFmpeg sans réseau.
Le rapport est lié à la version et à l’empreinte du fichier analysé. Aucun
paiement, publication ni validation juridique automatique. Un fichier rejeté
doit être remplacé par un original conforme, pas simplement réencodé à un débit
plus élevé. Si Docker est indisponible, le moteur attend et réessaie ; les
brouillons restent bloqués jusqu’à l’enregistrement d’un résultat valide.

Un fichier non conforme peut être retiré puis remplacé sans recréer ses crédits.
Un super-administrateur peut supprimer de la liste un brouillon jamais approuvé
ni publié : son audio et son analyse sont retirés, la trace d'audit et le
brouillon archivé sont conservés. Aucun titre soumis, approuvé ou ayant déjà fait
l'objet d'une publication ne peut être supprimé par cette action.
