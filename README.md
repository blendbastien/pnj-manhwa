# Portrait – Manhwa · Régie MJ

**4.7.0 en essai sur Foundry VTT 13.** Ouvre Portrait depuis les contrôles de jetons avec un compte MJ. La régie réutilise les groupes, portraits et réglages de la version 4.6.0 sans migration.

## Essayer la régie

- Dans **Coulisses**, choisis un groupe, puis clique sur un portrait pour le faire entrer. La recherche ignore les accents. Tu peux aussi déposer des acteurs ou un dossier dans cette zone.
- Le **micro** donne ou retire la parole. Plusieurs personnages peuvent parler ensemble. **Fin de parole** éteint les micros.
- La **croix** retire un personnage de la scène pour tous ses groupes. Pour le retirer d'un seul groupe à l'écran, sélectionne ce groupe puis fais un clic droit sur le portrait. Les acteurs sont conservés.
- **Faire entrer le groupe** et **Masquer le groupe** concernent le groupe sélectionné et ses sous-groupes. **Vider la scène** retire tous les portraits de l'écran.
- En haut, clique sur le compteur pour suspendre la diffusion. Tu peux alors préparer les entrées dans la régie et cliquer sur le bouton de lecture pour reprendre. Sur une scène vide initiale, la première entrée déclenche la diffusion.
- **Vue joueurs** permet de vérifier les noms et silhouettes en public ou pour un joueur choisi. Cet aperçu local montre le contenu de la disposition commune. Les pages, le placement et la taille sur le poste du joueur peuvent différer.
- Les trois modes règlent l'affichage général. Le menu **…** donne accès aux exceptions par groupe. Le clic droit sur un portrait ouvre ses réglages.
- **Groupes** retrouve la vue classique avec l'arborescence, les mondes et l'import. Le bouton **Régie** ramène à la scène.

## Installation d'essai

Pour un essai isolé, utilise une instance de test de Foundry 13. Ferme l'instance et décompresse le dossier `pnj-manhwa` du ZIP dans `Data/modules`. Relance Foundry et active le module **Portrait - Manhwa (essai Régie)**. L'identifiant est celui de la version stable. Conserve une copie de la version précédente hors du dossier des modules si tu la remplaces.

Les commandes de scène agissent sur le monde ouvert. Seuls la recherche, la navigation dans la régie et l'aperçu restent locaux. Pour revenir à la version stable, remplace le dossier d'essai par celui du [paquet 4.6.0](https://github.com/blendbastien/pnj-manhwa/releases/tag/4.6.0) à l'arrêt. Le lien du manifeste officiel continue de suivre la version publique.

## Changements

- **4.7.0 en essai** — Régie MJ, accès à la vue classique et aperçu par joueur. Les cartes conservent leurs images lors d'une prise de parole. La scène regroupe les recalculs liés aux chargements d'images et aux sorties simultanées.
- **4.6.0** : mode d'affichage en bouton dans la fenêtre (En bas / Devant / Les deux) et au clic droit de chaque groupe et sous-groupe ; Paramètres › « Disposition par défaut » : un encadré pour les portraits en bas, un pour ceux de devant ; images nettes (la 4.5.0 les rendait molles).
- **4.5.0** : fenêtre simplifiée (plus de barre des groupes, de mises en scène ni de curseurs rapides) ; clic sur un groupe = « Tout activer » (vert) / « Tout supprimer » (rouge, retire de l'écran) ; groupes allumés quand ils ont des personnages à l'écran ; clic molette sur un portrait = retiré du groupe ; groupes triés par monde, import depuis les dossiers d'acteurs ou un autre monde, export en fichier ; images réduites proprement (orateur net) ; réponse immédiate au clic ; aperçu de « Personnaliser » calé sur l'image.
- **4.1.2** : plus aucune bulle d'aide au survol dans tout le module (ni les petites lignes de conseils) ; la colonne des personnages sans place défile à la molette et tous ses carrés sont atteignables.
- **4.1.1** : la barre de macros de Foundry disparaît quand des personnages sont à l'écran ou que la barre des groupes est ouverte (réglage : toujours cachée / toujours visible) ; les personnages qui n'ont pas la place deviennent de petits carrés en colonne à droite, juste à gauche du chat (clic : il entre dans la rangée, glisser : choisir sa place, clic droit : ses réglages) ; noms trop longs raccourcis (…) au lieu d'empiéter ; règle des noms : jamais cachés par l'interface ni sous le bas de l'écran, ils remontent juste au-dessus ; rien ne passe sous le chat ni la barre latérale ; la rangée ne descend plus sous le bas de l'écran.
- **4.1.0** : plus de plaque de verre ; cadres au choix pour les personnages à l'écran (aucun, arrondi, carré, science-fiction, médiéval, verre, manhwa), réglables (arrondi, épaisseur, couleur, opacité, lueur, fond), pour tous, par groupe ou par portrait ; mode « noms seulement » : une rangée de noms au-dessus de la barre de macros, le MJ déplie / replie chaque personnage d'un clic sur son nom ; à l'écran (MJ) : glisser un personnage ou son nom pour changer sa place, le lever pour le retirer, déposer un acteur ou un dossier sur la bande qui apparaît en bas pour l'ajouter, clic droit sur un personnage = ses réglages en direct, roue crantée au bout de la rangée = Paramètres ; « Style » devient « Paramètres » (roue crantée) ; barre des groupes refaite : une ligne, le reste dans « Groupes » (grille de tous les groupes et sous-groupes avec recherche), croix rouge pour tout retirer, bouton « Ouvrir » retiré ; plus de pastille rouge derrière l'œil.
- **4.0.2** : par défaut, les personnages se serrent : chacun prend la largeur de son image et, s'il n'y a pas la place, tous rapetissent ensemble puis se chevauchent (l'ancienne disposition « emplacements fixes » reste au choix dans Style) ; réglages rapides dans la fenêtre : hauteur des personnages, opacité de ceux qui ne parlent pas, opacité de tous quand personne ne parle (aussi dans Style).
- **4.0.1** : tous les personnages affichés ont la même hauteur ; le verre suit exactement l'image ; noms sobres (plus de fond, trait fin facultatif) ; fenêtre : œil vert sur les portraits à l'écran, rien sinon ; Montrer l'image : juste le nom (plus d'origine ni de rang), 7 secondes par défaut au lieu d'illimitée (préréglages illimités passés à 7 s une fois).

- **4.0.0** : refonte complète. Fusion avec Exposition (« Montrer l'image » : clic droit sur acteurs, objets, journaux ; bouton sur les fiches ; fenêtre Montrer l'image). Affichage unique façon visual novel : emplacements en bas de l'écran (nombre selon largeur et écart, ou fixé), sprites détourés, plaque de verre, reflet au sol, noms en bandeau de verre ; l'orateur passe devant, les autres s'enfoncent et pâlissent. Fenêtre très simple : groupes à gauche, portraits au centre, tout se règle par clic droit (Personnaliser un groupe, un portrait) et dans la fenêtre Style. L'ancien affichage en panneaux est retiré.

- **3.6.1** : Visual Novel : chaque personnage a sa place, plus rien ne sort de l'écran ; trop de monde = ils se chevauchent du bord gauche au bord droit, puis rapetissent un peu ; noms raccourcis à la largeur disponible. Barre des groupes masquée par défaut : bouton « barre des groupes » dans les Jetons, bouton « Barre » dans la fenêtre, croix sur la barre, raccourci clavier à choisir.

- **3.6.0** : **mode Visual Novel** (Paramètres › Visual Novel, ou bouton en haut de la fenêtre) : personnages en pied en bas de l'écran, nom en haut ; sans orateur tout le monde est en avant, avec un orateur les autres s'enfoncent, rapetissent, pâlissent ; réglages de hauteur, écart, placement, décalages, vitesse, enfoncement, opacité, assombrissement, taille, et pour les noms position, décalages, taille, opacité, bandeau. Image Visual Novel par portrait (« Modifier »). **Barre de raccourcis** au-dessus de la barre de macros (MJ) : « Groupe actuel » (favori, étoile) puis chaque groupe principal, clic = afficher / retirer, clic droit = Groupe actuel ; boutons mode, aucun orateur, tout retirer, ouvrir. **Aperçu retiré** de la fenêtre.

- **2.4.0** : groupes, PNJ, préréglages et scène : lecture et écriture sous verrou — deux modifications rapprochées (curseur pendant qu'une fenêtre de saisie est ouverte, deux MJ) ne s'effacent plus l'une l'autre.
- **2.3.2** : polices fournies par Manhwa Sheet (plus de Google Fonts).

## Anciennes notes de la version 2.3

Groupes de PNJ (acteurs Foundry) et panneaux de portraits à l'écran des joueurs.

**2.3.1** — La scène passe sous l'interface de Foundry/Forge (barres et boutons de droite) : un grand groupe qui déborde ne bloque plus rien, les portraits restent derrière.

**2.3.0** — **Thèmes d'apparence** (Apparence › Thème) : Doré — fantasy (cadres dorés, parchemin, Cinzel), Fenêtre système (bleu), Rouages — steampunk, Néon — cyberpunk, Velours — noblesse, Sang — dark fantasy, Sobre ; « Personnalisé » garde la couleur d'orateur au choix. Noms plus jamais bleutés : un nom pas encore révélé s'affiche en clair pour le MJ avec un petit œil barré. Noms longs : retour à la ligne dans le portrait (3 lignes max).

**2.2.0** — refonte de la fenêtre MJ : boutons colorés (vert = afficher/révéler, rouge = retirer/supprimer, bleu = ajouter, violet = orateur), titres en gras, plus d'étiquettes ni de tri. **Groupes personnalisables** : couleur (pastilles ou sélecteur) et **zone d'écran** (bas, haut, gauche, droite, milieu — chaque zone a son propre emplacement). Bouton **Révéler tous les noms** / Cacher tous les noms du groupe. Une seule fenêtre **Modifier** par PNJ (nom affiché, image, cadrage, silhouette, nom visible). Croix de fermeture rétablie. Scène : barre de réglages intégrée à l'en-tête du panneau (au survol), plus d'icône bulle sur l'orateur (seulement le halo), portraits toujours au même format (corrige les images écrasées), noms toujours sur un fond sombre.

**2.0.0** — refonte : **taille en pixels** (curseur dans l'en-tête de chaque panneau au survol, poignée en bas à droite, bandeau « À l'écran » dans la fenêtre), plus de pourcentages ni de molette ; **mode compact** par panneau (rectangles serrés sans espace, noms petits dans le portrait — pour mettre 50 PNJ à l'écran) ; **orateur** = liseré de la couleur d'accent et nom en évidence, les autres légèrement estompés — plus de brillance, plus d'animation, plus de filtres (c'est ce qui faisait briller certaines images) ; **mises en scène** : enregistrer ce qui est à l'écran (panneaux, tailles, positions, orateurs) sous un nom, recharger d'un clic ; **apparence** repliée dans un seul bloc (couleur, position, cadre, format, noms, police, taille par défaut, bord, arrondi, espace, fond, estompage, noms des groupes, étiquettes, titre) — les six thèmes sont remplacés par la couleur d'accent (l'ancien thème est converti) ; fenêtre simplifiée : œil sur chaque groupe = tout le groupe à l'écran, PNJ en grille de portraits avec les boutons au survol. Les joueurs gardent une disposition personnelle (déplacer, taille, compact, replier ; bouton ↺ pour revenir à celle du MJ).

- **Groupes** : créés dans la fenêtre (bouton *PNJ Manhwa* dans les contrôles de jetons, MJ seulement) ; un acteur peut être dans plusieurs groupes ; couleur et zone d'affichage, ordre manuel par glisser, recherche.
- **Ajout** : glisser des acteurs depuis le répertoire vers la grille, ou « Ajouter des PNJ ».
- **Nom caché par défaut** : les joueurs voient `???` tant que le nom n'est pas révélé (œil sur la carte). Alias et image de remplacement, portrait masquable (silhouette), cadrage (position + zoom).
- **Orateurs** : plusieurs possibles ; bouton violet dans la fenêtre, ou clic MJ sur un portrait de la scène. Son doux facultatif.
- Données dans les réglages du monde (conservées aux mises à jour).

## Vérification de la régie depuis le dépôt

Les tests simulent les services de Foundry et chargent les scripts et feuilles de style du module dans Chromium. Ils utilisent des portraits fictifs et ne nécessitent aucune connexion à un monde. Avec Python 3.10 ou plus récent et Playwright, installe Chromium avec `python -m playwright install chromium`, puis exécute `python tests/regie.py` depuis la racine du dépôt. La variable facultative `CHROMIUM_PATH` permet d'utiliser un navigateur déjà installé.
