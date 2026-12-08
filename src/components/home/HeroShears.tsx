/**
 * Tesoura de barbeiro em traço fino, como marca d'água no lado direito do hero.
 * O pivô fica em (0, 0) do viewBox; cada metade é um <g> que gira em torno dele.
 * Todo o movimento é CSS (transform/stroke-dashoffset), definido em index.css (.hero-shears).
 */
const HeroShears = () => (
  <div className="hero-shears" aria-hidden>
    <svg
      className="hero-shears__svg"
      viewBox="-590 -200 990 400"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      {/* Metade de baixo: lâmina inferior, anel superior com o descanso de dedo */}
      <g className="hero-shears__half hero-shears__half--b">
        <path
          pathLength={1}
          d="M206.1 -47.2 C160 -18 90 22 30 22 C-160 22 -400 10 -560 -2 L-30 -14 C50 -16 140 -40 201 -70"
        />
        <circle pathLength={1} cx="255" cy="-70" r="54" />
        <circle pathLength={1} cx="255" cy="-70" r="41" />
        <path pathLength={1} d="M305.7 -88.5 C328 -101 352 -99 368 -83" />
      </g>

      {/* Metade de cima: lâmina superior, anel inferior */}
      <g className="hero-shears__half hero-shears__half--a">
        <path
          pathLength={1}
          d="M206.1 47.2 C160 18 90 -22 30 -22 C-160 -22 -400 -10 -560 2 L-30 14 C50 16 140 40 201 70"
        />
        <circle pathLength={1} cx="255" cy="70" r="54" />
        <circle pathLength={1} cx="255" cy="70" r="41" />
      </g>

      {/* Parafuso do pivô */}
      <g className="hero-shears__pivot">
        <circle pathLength={1} cx="0" cy="0" r="8" />
        <circle pathLength={1} cx="0" cy="0" r="2.5" />
      </g>
    </svg>
  </div>
);

export default HeroShears;
