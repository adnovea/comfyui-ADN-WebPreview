# Any Web Preview (ADN)

**Node ID :** `ADN_Any_Web_Preview_Node`  
**Catégorie :** `ADN/Media web`

## Aperçu

Le nœud **Any Web Preview (ADN)** exécute un serveur HTTP et WebSocket léger directement dans ComfyUI pour diffuser en temps réel n'importe quelle donnée connectée (`IMAGE`, `VIDEO`, `AUDIO`, `MASK`, `STRING`, `JSON`, `LATENT`, etc.) vers le visualiseur web externe **ADN Media Viewer** dans un navigateur, sans enregistrer de fichiers permanents sur le disque.

Selon le type détecté à l'exécution :

* **Images et Masques** sont encodés en RAM au format compressé **WebP**.
* **Vidéos** sont encodées trame par trame en RAM au format **WebP** avec contrôles lecture/pause (`▶`/`⏸`) et retour au début (`⏮`) compatibles tous navigateurs (en pause par défaut).
* **Audio** est encodé en RAM au format **MP3** (avec repli automatique **WAV**) et lu via un lecteur HTML5 intégré.
* **Textes, JSON et Objets ComfyUI** sont formatés avec compteur de lignes/caractères et bouton de copie rapide dans le presse-papiers.

---

## Paramètres

### Entrées requises

* **`any_input`** (`*` — Générique) : N'importe quelle sortie ComfyUI (`IMAGE`, `VIDEO`, `AUDIO`, `MASK`, `STRING`, `DICT`, `LIST`, `LATENT`, etc.) à inspecter, encoder en RAM et diffuser en direct vers le visualiseur web externe.
* **`port`** (`INT` — par défaut : `8101`, min : `1024`, max : `65535`) : Le port TCP local utilisé par le serveur HTTP/WebSocket (accessible via `http://<ip-serveur>:<port>`).
* **`quality`** (`INT` — par défaut : `85`, min : `10`, max : `100`) : Qualité de compression appliquée aux images/vidéos WebP et à l'encodage audio MP3 avant diffusion via WebSocket.
* **`allow_lan`** (`BOOLEAN` — par défaut : `True`) : Autorise l'accès au visualiseur web depuis d'autres appareils du réseau local (`0.0.0.0`). Lorsqu'il est désactivé (`False`), l'accès est restreint uniquement à la machine locale (`127.0.0.1`).

### Entrées optionnelles

* **`file_name`** (`STRING`, forceInput) : Nom de fichier optionnel affiché sous la carte en mode **Grille** et dans la barre d'outils en mode **Plein écran**. Reste masqué s'il est vide.
* **`metadata_json`** (`STRING`, forceInput) : Dictionnaire de métadonnées JSON optionnel affiché dans une infobulle après 1 seconde de survol en mode **Grille**.

---

## Utilisation rapide

1. Définissez le **`port`** souhaité (par défaut `8101`) et cliquez sur le bouton **Launch Web Viewer** du nœud (ou ouvrez manuellement `http://<ip-serveur>:8101`).
2. Reliez n'importe quelle sortie de votre workflow à l'entrée **`any_input`** (et connectez éventuellement **`file_name`** et **`metadata_json`**).
3. À chaque exécution, le flux média ou texte est immédiatement envoyé au navigateur connecté via WebSocket.



---

## Fonctionnalités du Media Viewer

### Contrôles de la barre d'outils

* **Barre d'outils rétractable (`<` / `>`)** : Cliquez sur l'icône en haut à gauche pour masquer la barre de navigation supérieure et étendre la zone d'affichage à 100 % de la fenêtre du navigateur (en ne laissant qu'un bouton flottant pour la rétablir).
* **Mode Grille / Plein écran** : Basculez entre une galerie réactive multi-éléments (**Grille**) et une vue détaillée d'un seul élément (**Plein écran**) avec zoom à la molette, déplacement par glisser-déposer et navigation au clavier (`←` / `→` / `Échap`).
* **Conservation de l'historique** : Choisissez de conserver tous les éléments reçus, de limiter la galerie aux **50** ou **20** derniers éléments, ou de ne garder que le dernier élément (**Aucun**).
* **Effacer (Clear)** : Vide immédiatement tous les éléments actuellement affichés dans le visualiseur.
* **Compteur d'éléments** : Affiche le nombre total d'éléments chargés dans la galerie (ainsi que le pourcentage de zoom actif et le nom du fichier en mode Plein écran).
* **Interface multilingue (15 langues)** : Détection automatique de la langue du navigateur avec un sélecteur manuel prenant en charge :
  * English (`en`), Français (`fr`), Deutsch (`de`), Español (`es`), Italiano (`it`), Português (`pt`), 简体中文 (`zh`), 繁體中文 (`zh-TW`), हिन्दी (`hi`), Bahasa Indonesia (`id`), العربية (`ar`), বাংলা (`bn`), 日本語 (`ja`), 한국어 (`ko`), اردو (`ur`).
* **À propos / Aide (`?`)** : Ouvre une fenêtre d'information affichant la version du visualiseur, la date de publication, les crédits et le lien vers le dépôt du projet.
* **État de la connexion** : Indicateur WebSocket en temps réel affichant `Connecté`, `Déconnecté` ou `Reconnexion...` avec reconnexion automatique.

### Cartes médias et inspection interactive

* **Texte, JSON et Objets ComfyUI** : Affiche le nombre de lignes et de caractères (`#index (TYPE • X L • Y C)`), le texte formaté à chasse fixe (monospace) et un bouton de copie rapide dans le presse-papiers avec confirmation visuelle.
* **Audio (`MP3` / `WAV`)** : Affiche la durée, la fréquence d'échantillonnage et le nombre de canaux (`#index (Xs • XHz • Xch)`) avec un lecteur audio HTML5 intégré.
* **Vidéo (`WebP`)** : Affiche la résolution, la cadence d'images et la durée (`#index (WxH • Xfps • Xs)`) avec une barre de contrôle image par image (Lecture/Pause `▶`/`⏸`, Retour au début `⏮`, compteur d'images en direct `courante/total` et voyant d'état — en pause par défaut).
* **Images et Masques (`WebP`)** : Affiche les dimensions de résolution (`#index (WxH)`) et le nom de fichier optionnel sous chaque carte en mode Grille.
* **Infobulle de métadonnées au survol** : Maintenir le pointeur de la souris sur une carte pendant 1 seconde en mode Grille affiche une fenêtre flottante contenant toutes les paires clé-valeur intégrées via `metadata_json`.
