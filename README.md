# Portrait – Manhwa · 4.9.1

**Foundry VTT 13** · [Manifeste pour Forge](https://github.com/blendbastien/pnj-manhwa/releases/latest/download/module.json) · [Guide du MJ](DOCUMENTATION.md)

Ouvre **Jetons → Portrait - Manhwa · Régie MJ**. La colonne **Groupes**, les portraits en scène et les **Coulisses** sont réunis dans une seule fenêtre. Tu peux changer de groupe pendant un dialogue sans perdre de vue les personnages qui parlent.

## Préparer une scène

1. Crée un groupe avec **+ Groupe** ou ouvre **Importer**. Glisse des acteurs ou un dossier sur son nom.
2. Clique sur un portrait dans les coulisses pour le faire entrer. Utilise le micro pour lui donner la parole, la croix pour le faire sortir.
3. Choisis **En bas**, **Devant** ou **Les deux** au-dessus des portraits. Pour une exception, ouvre **… → Affichage du groupe**.
4. Clique sur le compteur pour suspendre la diffusion. Prépare les prochaines entrées, puis reprends avec le bouton de lecture. **Vue joueurs** permet de vérifier ce qui est visible pour le public ou pour un joueur.

## Retrouver ses réglages

- **Paramètres** ouvre les onglets **Général**, **En bas** et **Devant**. Le raccourci des réglages Foundry mène à la même fenêtre.
- Un clic droit sur un portrait ouvre le même menu depuis la régie, le bandeau ou un panneau. **Personnaliser le portrait** permet de régler sa position et sa taille avec un aperçu local avant validation.
- **Montrer l’image** se trouve dans la barre de la régie, sur les fiches et dans les menus des répertoires. Le raccourci clavier reste disponible.

## Mise à jour

Mets à jour le module existant et relance le monde. L’identifiant `pnj-manhwa`, les groupes, les appartenances, les réglages MJ, les images et les préférences des joueurs restent en place. Aucun import de sauvegarde n’est nécessaire.

## Correctif 4.9.1

Dans **Paramètres → En bas → Disposition**, le curseur **Hauteur** affiche et enregistre la valeur utilisée par les portraits. Si un groupe impose sa hauteur, son nom apparaît sous le curseur. Clique sur **Utiliser la hauteur générale** pour retirer uniquement cette exception. Les autres réglages du groupe restent en place.

## Nouveautés de la 4.9.0

- **Paramètres → En bas → Disposition** règle la hauteur depuis une base fixe. Le portrait et son cadre grandissent vers le haut, y compris avec le miroir.
- Les emplacements de largeur fixe deviennent le seul rangement en bas. La largeur, le nombre de places, les écarts et les positions personnalisées sont conservés.
- Les réglages d’image rejoignent **Disposition**. **Mode Dépli** affiche les noms et ouvre les portraits au clic.
- Pour la couleur du cadre et de l’orateur, clique sur une teinte ou fais un clic droit pour voir huit nuances. Le sélecteur personnalisé reste disponible.

## Nouveautés de la 4.8.0

- L’arborescence des groupes remplace le sélecteur et la vue classique. Le tri par monde, les sous-groupes et les transferts sont accessibles pendant la diffusion.
- Un personnage déjà en scène disparaît des coulisses de tous ses groupes. Un panneau fusionné ne montre chaque acteur qu’une fois.
- La pause s’applique aussi aux menus et aux dépôts. Les portraits réutilisent leur image lors d’une rentrée rapide.
- Le mode général se choisit dans la régie. Réinitialiser le style d’un affichage conserve le mode choisi.

## Vérification de la régie depuis le dépôt

Les tests simulent les services de Foundry et chargent les scripts et feuilles de style du module dans Chromium. Ils utilisent des portraits fictifs et ne nécessitent aucune connexion à un monde. Avec Python 3.10 ou plus récent et Playwright, installe Chromium avec `python -m playwright install chromium`, puis exécute `python tests/regie.py` depuis la racine du dépôt. La variable facultative `CHROMIUM_PATH` permet d'utiliser un navigateur déjà installé.

<details>
<summary>Historique des versions précédentes</summary>

- **4.7.0** — Régie MJ, accès à la vue classique et aperçu par joueur. Les cartes conservent leurs images lors d'une prise de parole. La scène regroupe les recalculs liés aux chargements d'images et aux sorties simultanées.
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

</details>
