# Gradium Merch : contexte du projet

*Récap au 2 décembre 2026, à coller dans un projet Claude pour reprendre le travail.*

## Le projet en une phrase

Un store web pour le merch de **Gradium** (https://gradium.ai/), une IA de transformation de voix proche d'ElevenLabs. Guillaume, designer, crée le merch et a dessiné les maquettes dans Figma. Le site les reproduit **au pixel près**.

## Le principe de l'expérience

On découvre la collection **en écoutant un son**. Ce n'est pas une grille de produits classique :

1. **Écran d'accueil** (environ 1 s) : le logo Gradium:Shop et « /Welcome to the store » sur fond gris clair, puis un fondu.
2. **Le spectre en soie** : au centre, la forme du son est dessinée par 26 fils fins et 3 600 particules qui glissent dessus. Sa forme vient du **volume réel** du fichier audio. Au chargement, les particules arrivent en désordre puis forment le spectre.
3. **Le bouton play** (« Discover the collection ») lance le son. Une tête de lecture, un trait noir fin avec un point en haut, avance sur le spectre. On peut cliquer ou glisser sur le spectre pour avancer ou reculer, et utiliser les flèches ← → du clavier.
4. **Les lettres G-R-A-D-I-U-M** apparaissent en pastilles noires sur le spectre au fil du son. À la fin, elles se regroupent au centre pour écrire GRADIUM.
5. **Les 5 produits** sont alignés sous le spectre. Ils sont estompés (30 %) avant d'être atteints. Quand la tête de lecture arrive sur un produit, une **gerbe de particules** part du spectre vers lui et il s'allume. Le produit en cours grossit légèrement (110 %).
6. **La fiche produit** s'ouvre au clic, dans un panneau flouté en bas de l'écran : nom, prix, description, choix de taille et bouton « Add to cart ». Si on clique sur un produit pendant l'écoute, le son saute à ce produit.
7. **En bas** : un minuteur au format 00:00,00, un bouton panier, un bouton « Sound: On/Off ». À la fin du son, le texte sous le bouton devient « Listen again ».

## Les produits

| Produit | Prix | Tailles | Accroche |
|---|---|---|---|
| GR-POLO | 89 € | S / M / L | Polo de rugby noir, col blanc, bande « Gradium » sur la poitrine |
| GR-LONGSLEEVE | 59 € | S / M / L | Tee blanc sur manches noires, Gradium le long du bras. « Low latency. Long sleeves. » |
| GR-KEYCHAIN | 15 € | One size | Porte-clés avec le wordmark. « It won't talk back. Yet. » |
| GR-CAP | 35 € | One size | Casquette blanche, wordmark devant |
| GR-HOODIE | 99 € | S / M / L | Hoodie noir, petit logo sur la poche |

Les textes sont en anglais. L'interface et les commentaires du code sont en français.

## Décisions prises

- **Vitrine seulement pour l'instant** : pas de paiement, de stock ni de commande. « Add to cart » ferme simplement la fiche et le bouton panier ne fait rien encore.
- **Partir des maquettes Figma de Guillaume**, ne pas inventer de direction visuelle.
- **Mise à l'échelle** : la maquette fait 1440 × 1024 px. Une unité `--u` adapte tout à la fenêtre comme un « zoom » proportionnel. Chaque mesure du code est une mesure de la maquette multipliée par `--u`.
- **Typo Inter** (et non Geist, la police par défaut du template).
- Les produits du même rang sont tous alignés sur la même ligne.
- Le porte-clés et la casquette affichent « One size » plutôt que pas de sélecteur de taille.

## Historique (commits)

1. **17 oct.** : template de base Next.js 16 + shadcn (preset Nova).
2. **4 nov.** : construction de toute l'expérience du store (spectre, lecteur, produits, fiche).
3. **4 nov.** : déclaration de Next.js comme framework pour Vercel (`vercel.json`).
4. **4 nov.** : retouches du lecteur et de la mise en page, nouvelles icônes play et panier.
5. **4 nov.** : spectre en soie plus ouvert.
6. **4 nov.** : tête de lecture en trait plein fin.
7. **4 nov.** : textes et prix des produits, boutons du lecteur plus petits.

**En cours, pas encore commité** : fond de la fiche produit passé en gris à 60 % (`--color-shop-panel`), « One size » pour le porte-clés et la casquette, nouvelle image de la casquette.

## Stack technique

- Next.js 16, React 19, TypeScript, Tailwind CSS v4, shadcn/ui (composant Dialog), lucide-react.
- Le spectre est dessiné dans un `<canvas>`, sans librairie d'animation.
- Code sur GitHub : `guillaumebth/gradiuem-merch`. Prévu pour être déployé sur Vercel.
- Le fichier `CLAUDE.md` du projet décrit la stack et les règles de travail. Guillaume est designer, pas développeur : il faut expliquer simplement et dire *pourquoi* on fait un choix.

## Où se trouve quoi

```
app/page.tsx                        → affiche la boutique
app/globals.css                     → couleurs du store (--color-shop-*), unité --u, animation d'accueil
components/shop/shop-experience.tsx → la page : son, état de lecture, assemblage de tout
components/shop/waveform.tsx        → zone du spectre : tête de lecture, lettres GRADIUM, glisser pour avancer
components/shop/silk-field.tsx      → dessin animé du spectre en soie et des gerbes de particules
components/shop/product-annotation.tsx → un produit : image, nom, bouton +
components/shop/product-dialog.tsx  → la fiche produit (panneau flouté)
components/shop/player-button.tsx   → bouton play/pause et bouton panier
lib/shop.ts                         → liste des produits, prix, textes, positions de la maquette
lib/silk.ts                         → réglages du spectre (nombre de fils, particules, amplitude…)
lib/waveform.json                   → volume du son, calculé à partir du mp3
scripts/generate-waveform.mjs       → recalcule waveform.json quand le son change
public/audio/shop.mp3               → le son du store (environ 640 Ko)
public/shop/                        → images des produits, logo, icônes play et panier
```

**Changer le son** : remplacer `public/audio/shop.mp3`, puis lancer `node scripts/generate-waveform.mjs public/audio/shop.mp3` (ffmpeg doit être installé). Le spectre et le moment où chaque produit s'allume se recalent automatiquement.

## Pistes pour la suite (rien n'est décidé)

- Un vrai panier : compteur sur le bouton panier, liste des articles ajoutés.
- Plus tard, du paiement (Shopify, Stripe…), ce qui sort du front pur.
- Une version mobile, la maquette actuelle étant pensée pour le desktop.
- Le déploiement sur Vercel.
