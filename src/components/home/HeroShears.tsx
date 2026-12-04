import fingerUrl from "@/assets/barber-shear-finger.png";
import thumbUrl from "@/assets/barber-shear-thumb.png";

/**
 * Tesoura de barbeiro ambiente: atravessa o hero devagar, atrás do texto.
 * Todo o movimento é CSS (transform/opacity), definido em index.css (.hero-shears).
 */
const HeroShears = () => (
  <div className="hero-shears" aria-hidden>
    <div className="hero-shears__track">
      <div className="hero-shears__body">
        <img className="hero-shears__half hero-shears__half--thumb" src={thumbUrl} alt="" decoding="async" draggable={false} />
        <img className="hero-shears__half hero-shears__half--finger" src={fingerUrl} alt="" decoding="async" draggable={false} />
      </div>
    </div>
  </div>
);

export default HeroShears;
