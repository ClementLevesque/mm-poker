import { HAND_RANK_LABELS, HandRank } from '@mm-poker/game-engine';

const HAND_DESCRIPTIONS: Array<{ rank: HandRank; desc: string }> = [
  {
    rank: HandRank.SevenOfCategory,
    desc: 'Les 7 cartes (2 privées + 5 communes) appartiennent toutes au même rayon.',
  },
  {
    rank: HandRank.FiveOfAKind,
    desc: '5 cartes ou plus de même valeur (possible grâce au sabot 5 × 13 × K et au Joker).',
  },
  { rank: HandRank.FourOfAKind, desc: '4 cartes de même valeur.' },
  {
    rank: HandRank.FiveOfCategory,
    desc: '5 ou 6 cartes du même rayon (plus rare qu’un Full avec 5 rayons !).',
  },
  {
    rank: HandRank.FullHouse,
    desc: '3 cartes d’une même valeur + 2 cartes d’une autre valeur.',
  },
  { rank: HandRank.ThreeOfAKind, desc: '3 cartes de même valeur.' },
  { rank: HandRank.TwoPair, desc: '2 paires de valeurs différentes.' },
  {
    rank: HandRank.Pair,
    desc: '2 cartes de même valeur (y compris dans le même rayon).',
  },
  {
    rank: HandRank.HighCard,
    desc: 'Aucune combinaison : départage sur les 5 plus fortes valeurs.',
  },
];

export const RulesPage = () => {
  return (
    <div className="space-y-6 pb-16 max-w-3xl">
      <div>
        <h1 className="text-2xl font-black text-stone-900">
          Règles de MM Poker
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          2 minutes par jour, du lundi au vendredi, sur un sabot commun unique
          de produits mon-marche.fr.
        </p>
      </div>

      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3 text-sm text-stone-700">
        <h2 className="text-base font-bold text-stone-900">
          Déroulement d’un cycle (1 semaine)
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Lundi matin :</strong> chaque joueur reçoit 2 cartes privées
            issues du sabot commun (5 rayons × 13 valeurs × K + K Jokers).
          </li>
          <li>
            <strong>Lundi à vendredi :</strong> 1 carte commune est révélée
            chaque jour (5 au total). Tu peux ouvrir <strong>1 booster de 2 cartes</strong>{' '}
            par jour et remplacer 0 ou 1 de tes cartes privées.
          </li>
          <li>
            <strong>Défausse définitive :</strong> les cartes non gardées ne
            retournent jamais dans la pioche.
          </li>
          <li>
            <strong>Zéro pénalité en cas d’absence :</strong> ne pas se connecter
            ne te disqualifie pas ; ta main reste évaluée automatiquement.
          </li>
          <li>
            <strong>Joker du Marché :</strong> 1 maximum en main. Il prend
            automatiquement la catégorie et la valeur optimales au calcul final.
          </li>
          <li>
            <strong>Points par rang :</strong> 1er = P points, 2e = P−1, …,
            dernier = 1 point. Le classement complet est révélé à la fin de la
            compétition !
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
        <h2 className="text-base font-bold text-stone-900">
          Hiérarchie des 9 combinaisons (de la plus forte à la plus faible)
        </h2>
        <ol className="divide-y divide-stone-100">
          {HAND_DESCRIPTIONS.map((item, idx) => (
            <li key={item.rank} className="py-2.5 flex items-baseline gap-3">
              <span className="w-6 shrink-0 font-black text-emerald-700">
                #{idx + 1}
              </span>
              <div>
                <div className="text-sm font-bold text-stone-900">
                  {HAND_RANK_LABELS[item.rank]}
                </div>
                <div className="text-xs text-stone-600">{item.desc}</div>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
