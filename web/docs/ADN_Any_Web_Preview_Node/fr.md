# Aperçu Web Universel (ADN)

**ID du nœud :** `ADN_Any_Web_Preview_Node` 
**Catégorie :** `ADN/Media web`

## Présentation

Le nœud **Aperçu Web Universel (ADN)** exécute un serveur HTTP et WebSocket léger et intégré dans ComfyUI afin de diffuser en temps réel n'importe quelle sortie connectée (`IMAGE`, `VIDEO`, `AUDIO`, `MASK`, `STRING`, `JSON`, `LATENT`, etc.) vers la visionneuse externe **ADN Media Viewer** dans un navigateur web, sans enregistrer de fichiers permanents sur le disque.
Selon le type détecté lors de l'exécution :

* **Les images et masques** sont encodés en mémoire vive (RAM) au format **WebP** compressé.
* **Les vidéos** sont encodées image par image en mémoire vive au format **WebP** avec des contrôles multi-navigateurs de lecture/pause (`▶`/`⏸`) et de retour au début (`⏮`) (en pause par défaut).
* **L'audio** est encodé en mémoire vive au format **MP3** (avec repli automatique vers **WAV**) et doté d'un lecteur audio HTML5.
* **Le texte, le JSON et les objets ComfyUI** sont mis en forme et affichés avec des compteurs de lignes/caractères ainsi qu'un bouton de copie vers le presse-papiers en un clic.

---

## Paramètres

### Entrées requises

* **`any_input`** (`*` — Générique / Wildcard) : N'importe quelle sortie ComfyUI (`IMAGE`, `VIDEO`, `AUDIO`, `MASK`, `STRING`, `DICT`, `LIST`, `LATENT`, etc.) à inspecter, encoder en mémoire vive et diffuser en direct vers la visionneuse web externe.
* **`port`** (`INT` — par défaut : `8101`, min : `1024`, max : `65535`) : Le port TCP local utilisé par le serveur HTTP/WebSocket (accessible à l'adresse `http://<ip-serveur>:<port>`).
* **`quality`** (`INT` — par défaut : `85`, min : `10`, max : `100`) : Qualité de compression appliquée aux images/vidéos WebP et à l'encodage audio MP3 avant la diffusion via WebSocket.
* **`allow_lan`** (`BOOLEAN` — par défaut : `True`) : Autorise l'accès à la visionneuse web depuis d'autres appareils du réseau local (`0.0.0.0`). Lorsqu'il est désactivé (`False`), l'accès est restreint uniquement à la machine locale (`127.0.0.1`).

### Entrées facultatives

* **`file_name`** (`STRING`, forceInput) : Nom de fichier facultatif affiché sous la carte en mode **Grille** et dans la barre d'outils en mode **Plein écran**. Reste masqué s'il est vide.
* **`metadata_json`** (`STRING`, forceInput) : Dictionnaire de métadonnées JSON facultatif affiché dans une infobulle au survol après 1 seconde en mode **Grille**.

---

## Utilisation rapide

1. Définissez le **`port`** souhaité (`8101` par défaut) et cliquez sur le bouton **Launch Web Viewer** sur le nœud (ou ouvrez manuellement `http://<ip-serveur>:8101`).
2. Connectez n'importe quelle sortie de votre workflow à **`any_input`** (et reliez éventuellement **`file_name`** et **`metadata_json`**).
3. À chaque exécution, le contenu média ou texte est immédiatement envoyé au navigateur web connecté via WebSocket.

---

## Fonctionnalités de la visionneuse média

### Contrôles de la barre d'outils

* **Barre d'outils rétractable** : Cliquez sur l'icône en haut à gauche [<] pour masquer la barre de navigation supérieure et étendre la visionneuse à 100 % de la fenêtre du navigateur (ne laissant qu'un bouton flottant de restauration).
* **Mode Grille / Plein écran** : Basculez entre une galerie réactive multi-éléments (**Grille**) et une vue détaillée d'un seul élément (**Plein écran**) avec zoom à la molette, déplacement par cliquer-glisser et navigation clavier avec les flèches (`←` / `→` / `Échap`).
* **Rétention de l'historique** : Choisissez de conserver tous les éléments reçus, de limiter la galerie aux **50** ou **20** derniers éléments, ou de ne garder que le dernier élément (**Aucun**).
* **Effacer (Clear)** : Masque immédiatement tous les éléments actuellement affichés dans la visionneuse. Appuyez sur F5 pour restaurer tous les éléments.
* **Compteur d'éléments** : Affiche le nombre total d'éléments actuellement affichés dans la visionneuse (ainsi que le pourcentage de zoom actif et le nom du fichier en mode Plein écran).
* **Interface multilingue (15 langues)** : Détection automatique de la langue du navigateur avec un sélecteur manuel prenant en charge :
  * English (`en`), Français (`fr`), Deutsch (`de`), Español (`es`), Italiano (`it`), Português (`pt`), 简体中文 (`zh`), 繁體中文 (`zh-TW`), हिन्दी (`hi`), Bahasa Indonesia (`id`), العربية (`ar`), বাংলা (`bn`), 日本語 (`ja`), 한국어 (`ko`), اردو (`ur`).
* **À propos / Aide (`?`)** : Ouvre une fenêtre modale d'information affichant la version de la visionneuse, la date de publication, les crédits et le lien vers le dépôt du projet.
* **Statut de connexion** : Indicateur WebSocket en temps réel affichant `Connected` (Connecté), `Disconnected` (Déconnecté) ou `Reconnecting...` (Reconnexion...) avec reconnexion automatique.

### Cartes média et inspection interactive

* **Gestion individuelle des cartes** : Chaque carte dispose d'un bouton de fermeture (`✕`) dans le coin supérieur droit pour la retirer de l'affichage actuel sans supprimer les données sous-jacentes ; l'actualisation du navigateur (`F5`) restaure toutes les cartes fermées de la session en cours.
* **Texte, JSON et objets ComfyUI** : Affiche les compteurs de lignes et de caractères (`#index (TYPE • X L • Y C)`), le texte formaté à chasse fixe et un bouton de copie vers le presse-papiers en un clic situé dans le coin supérieur droit de la carte avec confirmation visuelle.
* **Audio (`MP3` / `WAV`)** : Affiche la durée (`#index (Xs)`) accompagnée d'un lecteur audio HTML5 intégré (ainsi que la miniature de pochette intégrée lorsqu'elle est disponible).
* **Vidéo (`WebP`)** : Affiche la durée (`#index (Xs)`) avec une barre de contrôle précise à l'image près (Lecture/Pause `▶`/`⏸`, barre de défilement temporel, compteur de temps écoulé/total et contrôles de volume/muet — en pause par défaut).
* **Images et masques (`WebP`)** : Affiche les dimensions de résolution (`#index (LxH)`) et les légendes de nom de fichier facultatives sous chaque carte en mode Grille.
* **Infobulle de métadonnées au survol** : Le survol d'une carte avec le pointeur de la souris pendant 1 seconde en mode Grille affiche une fenêtre flottante contenant toutes les paires clé-valeur intégrées dans `metadata_json` (y compris les aperçus miniatures).
