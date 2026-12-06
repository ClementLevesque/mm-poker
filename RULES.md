# Règles du jeu — mm-poker (mon-marche.fr)

## 1. Principe général

Jeu de cartes hebdomadaire autour des produits du catalogue **mon-marche.fr**, inspiré du poker mais simplifié et adapté à des sessions courtes (2 à 3 min/jour, 100 % gratuit).

- **Saison** : composée de **4 cycles hebdomadaires** (ajustable à 3 ou 4).
- **Cycle** : dure **1 semaine** (actions du lundi au vendredi, résultats le lundi suivant).
- **Objectif** : former chaque semaine la meilleure combinaison de cartes pour accumuler le plus de points sur la saison.

---

## 2. Participation, visibilité et équité

- **Inscription libre** : un joueur peut créer un compte à tout moment, mais **ne rejoint pas un cycle déjà en cours** ; il participe à partir du cycle suivant.
- **Confidentialité** : chaque joueur ne voit que **ses propres cartes privées** et les **cartes communes** déjà révélées.
- **Suspense de saison** : aucun classement global n'est publié en cours de saison. Les résultats hebdomadaires tombent le **lundi**, les points s'additionnent de semaine en semaine, et le **classement final + trophées** sont révélés en fin de saison.
- **Badges** : des badges cosmétiques (sans impact sur les points) peuvent être gagnés au fil des cycles et conservés d'une saison à l'autre (y compris par un joueur qui attend le prochain cycle).
- **Aucune obligation quotidienne** : ne pas se connecter un jour (ou toute la semaine) n'entraîne aucune pénalité ; le joueur joue automatiquement avec sa main initiale + les cartes communes. Se connecter augmente simplement ses chances d'améliorer sa main.
- **100 % gratuit** : aucune mécanique payante ni avantage lié aux commandes réelles.

---

## 3. Composition de la pioche commune (méthode du sabot)

Toutes les cartes proviennent d'une **pioche commune unique** pour l'ensemble des joueurs du cycle.

- **5 catégories** : `Fruits`, `Légumes`, `Boissons`, `Boucherie`, `Marée`.
- **13 valeurs** : de `1` à `13` (`13` étant la plus forte).
- **Dimensionnement automatique (`5 × 13 × K`)** :
  - Pour chaque couple `(catégorie, valeur)`, le sabot contient **`K` produits différents** issus de la base `mon-marche.fr` (soit `65 × K` cartes produit).
  - Au lancement du cycle, `K` est calculé selon le nombre de joueurs inscrits `P` :
    - `K = ceil((5 + 12 × P) / 65)`
    - *Exemples* : `K = 3` (195 cartes) jusqu'à 15 joueurs ; `K = 6` (390 cartes) jusqu'à 30 joueurs ; `K = 10` (650 cartes) jusqu'à 50 joueurs.
  - Les probabilités de combinaisons restent quasi identiques quel que soit `K`.
- **Jokers** :
  - **`K` jokers** sont ajoutés dans le sabot (1 par tranche de 65 cartes).
  - Un joker peut prendre **n'importe quelle valeur et n'importe quelle catégorie** lors du calcul final.
  - Un joueur peut détenir **au maximum 1 joker** en main.
- **Défausse définitive** : les cartes distribuées, non gardées ou remplacées ne retournent jamais dans la pioche pendant le cycle.

---

## 4. Déroulement d'un cycle

1. **Lundi matin (lancement)**
   - Le sabot est généré et mélangé.
   - Chaque joueur inscrit reçoit **2 cartes privées**.
2. **Du lundi au vendredi (5 jours de jeu)**
   - **1 carte commune** est révélée chaque jour pour tous les joueurs (**5 cartes communes** au total le vendredi).
   - Chaque joueur peut ouvrir **1 booster quotidien de 2 cartes** piochées dans la pioche commune.
   - Il peut choisir **0 ou 1 carte** du booster pour remplacer l'une de ses 2 cartes privées.
   - Les cartes non conservées et la carte remplacée sont **définitivement défaussées**.
   - Les boosters non ouverts ne sont pas reportables sur les jours suivants.
3. **Lundi suivant (résolution)**
   - Calcul automatique de la meilleure combinaison de chaque joueur.
   - Attribution des points de la semaine et lancement du cycle suivant.

---

## 5. Combinaisons et hiérarchie

Chaque joueur est évalué automatiquement sur la meilleure combinaison possible parmi ses **7 cartes** (`2 privées + 5 communes`), **sans notion de suite**.

Ordre de force (du plus faible au plus fort, aligné sur la rareté du sabot `5 × 13 × K`) :

1. **Carte haute**
2. **Paire** — 2 cartes de même valeur *(même si elles appartiennent à la même catégorie)*
3. **Double paire** — 2 paires de valeurs différentes
4. **Brelan** — 3 cartes de même valeur
5. **Full** — 3 cartes d'une valeur + 2 cartes d'une autre valeur
6. **5 cartes de même catégorie** *(inclut le cas de 6 cartes de même catégorie)*
7. **Carré** — 4 cartes de même valeur
8. **5 cartes (ou plus) de même valeur**
9. **7 cartes de même catégorie**

**Départage des égalités** : à combinaison égale, on compare d'abord la valeur des cartes composant la combinaison, puis les meilleures cartes restantes jusqu'à 5 cartes (ou 7 cartes pour la combinaison ultime).

---

## 6. Calcul des points et classement de saison

- À l'issue de chaque cycle, les `P` joueurs participants sont classés selon la force de leur main.
- **Points attribués selon le rang du cycle** :
  - 1er : `P` points
  - 2e : `P - 1` points
  - …
  - Dernier : `1` point
  - En cas d'égalité parfaite de main, les joueurs ex æquo reçoivent le même nombre de points (ceux de leur rang partagé).
- **Classement de saison** : somme des points obtenus sur les cycles de la saison. Le classement complet et les trophées sont révélés à la clôture du dernier cycle.
