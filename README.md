# Dret dans l'bouillon

Un jeu de surf en 3D, dans le navigateur. Une caméra te filme et le surfeur suit ton corps : tu te lèves, il prend la vague ; tu te penches, il monte ou descend la face ; tu t'accroupis, la lèvre lui passe au-dessus de la tête. « Dret », dans l'ouest de la France, veut dire droit. C'est le cousin marin de [Dré dans l'pentu](https://github.com/nightf69/surfer), le jeu de snowboard.

## Jouer

1. Ouvre https://nightf69.github.io/seasurfer/ dans Chrome ou Edge, sur un PC, branché à la télé si tu peux. (La page existe une fois GitHub Pages activé sur ce dépôt.)
2. Choisis la caméra du PC, ou le téléphone : dans ce cas, scanne le code affiché à l'écran.
3. Place-toi à deux ou trois mètres de la caméra, visible de la tête aux pieds, avec une lumière devant toi.
4. Suis l'échauffement, un geste à la fois. Lève les deux bras pour le passer.

Tu peux te tenir face à l'écran ou de profil. Choisis ton pied avant sur l'accueil.

## Les gestes

Pour prendre la vague, accroupis-toi pendant que la houle te soulève. Quand le repère entre dans la zone claire, lève-toi d'un coup. Trop tôt ou trop tard, tu pars lentement.

Pour tourner, laisse tout le corps partir sur le côté. Vers la vague, tu montes ; vers la plage, tu descends. Sans te pencher, la planche file à mi-hauteur, et ne marque presque rien.

Pour entrer dans le tube, accroupis-toi quand la vague se creuse. Reste bas tant que ça tient, relève-toi pour ressortir. Lever les deux bras te ralentit et t'enfonce plus loin.

Pour t'envoler, arrive vite en haut de la vague et détends-toi d'un coup. En l'air, penche-toi pour tourner sur toi-même. Une main vers les genoux attrape la planche.

La bande verticale, à droite de l'écran, montre ce qui vient. Le point orange, c'est toi. Le blanc qui monte derrière, c'est la mousse. Les sections turquoise vont se creuser.

## Trois façons de surfer

La session compte cinq vagues. Les points s'additionnent, et le record est gardé dans le navigateur.

La compétition se joue à quatre, en trois séries : quart de finale, demi-finale, finale. Chacun surfe trois vagues, notées sur dix, et garde ses deux meilleures notes. Les deux premiers passent.

La vague sans fin n'a pas de bout. Elle accélère, et ta distance s'arrête à la chute.

Les juges regardent la variété, la vitesse et les tubes. Refaire toujours la même figure rapporte de moins en moins.

Chaque houle a un numéro, affiché au départ. Pour retrouver les mêmes vagues, ajoute-le à l'adresse (`?houle=4807`).

## À plusieurs, en ligne

De deux à quatre joueurs, chacun devant son écran, avec sa caméra, son téléphone ou son clavier.

1. Sur l'accueil, choisis « Surfer à plusieurs, en ligne », écris ton nom et crée une partie.
2. Donne le code de cinq caractères aux autres, ou envoie-leur le lien du salon.
3. Chacun choisit ses commandes. Avec une caméra, l'échauffement se fait à ce moment-là.
4. Le créateur lance la série, d'un clic ou en levant les deux bras.

Tout le monde surfe les trois mêmes vagues, chacun sur son écran. Tu vois monter les notes des autres, pas leurs surfeurs. Les surfeurs du jeu prennent les places vides.

Échap ouvre le menu et la série continue. Si le créateur s'en va, la partie s'arrête.

## Au clavier, au doigt

Flèches gauche et droite pour se pencher, flèche haut pour s'accroupir, flèche bas pour ralentir. Garde Espace enfoncé puis relâche pour te lever ou sauter. X attrape la planche en l'air. Échap met en pause, M coupe le son.

Sur un écran tactile, pose le doigt : glisse sur le côté pour te pencher, vers le bas pour t'accroupir, et lâche pour te lever ou sauter.

## Ce que voit la caméra

L'image reste dans l'appareil qui filme. Avec le téléphone, seules les positions de dix-sept points du corps partent vers le PC, en liaison directe. Le service public de PeerJS met les deux appareils en relation au départ. S'il ne répond pas, il reste la caméra du PC.

En ligne, ton nom et tes notes partent chez les autres joueurs, jamais l'image. La liaison est directe, et les autres peuvent donc connaître ton adresse internet. Si un réseau refuse la liaison directe, elle passe, chiffrée, par un relais public de PeerJS.

## Ce qui a été essayé, et ce qui ne l'a pas été

Aucune vraie personne n'a encore joué. La lecture du corps vient de Dré dans l'pentu, sans changement ; ses mesures et ses points faibles sont dans le README de ce dépôt. Ici, un squelette calculé a fait tout l'échauffement puis surfé deux vagues jusqu'au bout. La webcam simulée de Chromium a servi à vérifier que la lecture démarre, sans personne dans l'image.

La difficulté a été réglée avec des joueurs simulés. Au clavier, sur seize vagues par niveau, un joueur qui garde longtemps les touches enfoncées tient en moyenne 28 secondes en facile, 10 en normal et 8 en difficile, avec des notes moyennes de 8,0, 3,5 et 2,8. Ne rien toucher après s'être levé mène au bout de la vague, avec 0,5 sur 10.

Le jeu en ligne a été essayé à deux joueurs, avec un navigateur et un service de mise en relation sur la même machine. À trois ou quatre, entre deux maisons ou par les relais de PeerJS, rien n'a été essayé. Le téléphone a été remplacé par une deuxième fenêtre du même ordinateur.

Personne n'a écouté les sons : leur chargement et leur volume ont été vérifiés par le calcul. Le jeu n'a pas été mesuré sur une vraie carte graphique.

Un défaut connu : dans les sections creuses, la lèvre cache parfois le surfeur, moins d'une seconde à chaque fois.

## Si le jeu rame

Au chargement, le jeu chronomètre la carte graphique et choisit une qualité d'image. La page peut se recharger une ou deux fois au premier lancement, le temps de trouver la bonne. En partie, il baisse la définition dès que des images arrivent en retard. Le menu pause permet de choisir l'image à la main.

Si l'accueil prévient que la 3D est calculée sans la carte graphique, active l'accélération graphique dans les paramètres du navigateur, rubrique Système. Un PC portable sur batterie peut aussi brider le navigateur : branche-le.

## Réglages dans l'adresse

`?mode=competition&niveau=difficile&pied=droit&cote=-1&heure=midi` prépare l'accueil. Les autres valeurs sont `session` et `sansfin`, `facile` et `normal`, `gauche`, `0` (les deux) et `1` (droite), `matin`.

`?qualite=haute`, `moyenne`, `basse` ou `legere` fixe la qualité d'image.

`?partie=KX4P9` ouvre l'écran en ligne avec ce code. C'est le lien que copie le salon.

`?lecture=CPU-lite` force la lecture du corps sur le processeur, utile si la carte graphique pose problème. Autres valeurs : `GPU-full`, `GPU-lite`, `CPU-full`.

## Lancer en local

Il n'y a rien à compiler.

```bash
python3 -m http.server 8000
```

Puis ouvre http://localhost:8000. La caméra du téléphone exige une adresse en https : elle ne marche donc qu'une fois le jeu en ligne.

## Le code

`js/main.js` tient les écrans, les entrées et la boucle. `vague.js` calcule la forme de la vague et ses sections, `glisse.js` la physique de la planche dessus, `regles.js` les figures et les notes, `epreuve.js` les modes et les rivaux.

`eau.js` et `ecume.js` dessinent la mer, la mousse et les embruns, `cote.js` la plage et la falaise, `rendu.js` le ciel et l'image finale. `surfeur.js` dessine et anime le personnage, `glisseur.js` le pose sur la vague, `vue.js` place la caméra. `son.js` fait les bruits et la musique. `reglage.js` choisit la qualité d'image. `pilote.js` surfe tout seul derrière l'accueil.

`pose.js` ouvre la webcam, `corps.js` transforme les points du corps en commandes, `echauffement.js` enchaîne les gestes du début, `lien.js` relie le téléphone. `partie.js` tient le salon en ligne : tous sont reliés au créateur, qui fait passer les points et les notes.

`outils/` ne sert pas au jeu. On y trouve le montage des sons et `outils/version_clavier.py`, qui prépare une copie sans caméra pour les pages qui interdisent la webcam.

## Sources

Vague, côte, surfeur et textures sont faits par du code. Les surfeurs du jeu sont inventés. Musiques et bruitages viennent d'enregistrements CC0 dont la liste est dans `sons/SOURCES.md`.

Bibliothèques incluses dans `vendor/` : Three.js (MIT), MediaPipe Tasks Vision et ses modèles de pose (Apache 2.0), PeerJS (MIT), qrcode-generator de Kazuhiko Arase (MIT). Polices : Bowlby One et Familjen Grotesk (SIL Open Font License 1.1).
