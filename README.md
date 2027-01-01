# Arène des Dragons

Jeu de combat de dragons au tour par tour, en 3D, dans le navigateur. Rien à installer.

> ## ➜ Le jeu passe sur [areneddra.fr](https://areneddra.fr/)
>
> L'Arène des Dragons a maintenant sa propre adresse : **https://areneddra.fr/**
> Si tu jouais sur l'ancienne page GitHub, ouvre-la une fois et touche « Y aller avec ma partie » : ta partie te suit.

C'est un projet personnel, gratuit. On y suit une histoire, on réunit des dragons, on affronte des boss, seul ou à deux. Le compte est facultatif : il sert à retrouver sa partie sur un autre appareil. Sur téléphone, le jeu se joue à l'horizontale.

## Fichiers principaux

- `index.html` : la page du jeu et le cœur du combat ; les autres fichiers `.js` de la racine ajoutent chacun un lieu, un écran ou des effets.
- `models/`, `img/`, `snd/` : modèles 3D, images, sons et voix.
- `confidentialite.html` : ce que le jeu garde, où, et comment le faire supprimer.

Il n'y a pas d'étape de construction : la branche `main` est publiée telle quelle. Le programme principal du serveur (comptes, parties en ligne) n'est pas dans ce dépôt ; deux morceaux y sont : `arene_serveur_dashboard.py` (signal de présence, tableau de bord) et `arene_serveur_stripe.py` (ancien essai de boutique, pas utilisé).

## Crédits

- Musiques : « Ascending the Vale », « Five Armies » et « Volatile Reaction » de Kevin MacLeod (incompetech.com), licence [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
- Bruitages : Fantasy Sound Effects Library de Little Robot Sound Factory (www.littlerobotsoundfactory.com), licence [Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/) ; Kenney, rubberduck, artisticdude, JaggedStone, qubodup, PWL et Oiboo (CC0) ; d'autres bruitages et les voix des cinématiques sont faits avec ElevenLabs.
- Les sons ont été coupés et convertis pour le jeu : détail fichier par fichier dans [snd/CREDITS.md](snd/CREDITS.md).
- Illustrations des dragons créées avec Gemini.
- Bibliothèques : three.js r128 et PeerJS 1.5.5 (licence MIT). Polices Anton et Inter, depuis Google Fonts.

## Questions, données personnelles

[Confidentialité et mentions](https://areneddra.fr/confidentialite.html). Pour une question ou une demande de suppression : écrire à support@areneddra.fr.
