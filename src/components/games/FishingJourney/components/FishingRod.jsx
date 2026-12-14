/**
 * Fishing Journey — the dock, the seated angler and the rod, drawn as one
 * coherent SVG so the geometry stays aligned. Presentational only.
 *
 * The figure is an illustrated, naturally proportioned angler (cap, face with
 * eye/brow/beard, fishing vest over a flannel shirt, trousers, rubber boots)
 * sitting on the dock edge with both hands on the rod. The `phase` prop drives
 * CSS-only animation: idle breathing, a back-and-forward cast swing around the
 * shoulder, a forward lean on a bite and a turning reel crank while reeling;
 * the rod bends via the `d` of `.fj-rig__rod` and the line follows the tip via
 * `--tip-y`.
 *
 * viewBox 400×370, `preserveAspectRatio="none"`; the drawn box is 50%×82% of
 * the 16:9 stage. The scene's waterline lands at viewBox y ≈ 180. The rod tip
 * rests at (336,108) → `--tip-x` / `--tip-y` 42% / 42%; per-phase tip heights
 * are mirrored in CSS so the line and <Bobber> always connect.
 */
export default function FishingRod({ phase = "ready" }) {
  return (
    <div className={`fj-rod fj-rod--${phase}`} aria-hidden="true">
      <svg
        className="fj-rig"
        viewBox="0 0 400 370"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="fjSkin" x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor="#e8bf92" />
            <stop offset="1" stopColor="#b58255" />
          </linearGradient>
          <linearGradient id="fjSkinDk" x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor="#c99a6c" />
            <stop offset="1" stopColor="#8c6238" />
          </linearGradient>
          <linearGradient id="fjJacket" x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0" stopColor="#748e57" />
            <stop offset="0.55" stopColor="#4c6539" />
            <stop offset="1" stopColor="#33472a" />
          </linearGradient>
          <linearGradient id="fjJacketDk" x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0" stopColor="#546d42" />
            <stop offset="1" stopColor="#293a20" />
          </linearGradient>
          <linearGradient id="fjTrouser" x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0" stopColor="#8e8160" />
            <stop offset="1" stopColor="#4e4631" />
          </linearGradient>
          <linearGradient id="fjTrouserDk" x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0" stopColor="#6d6247" />
            <stop offset="1" stopColor="#39321f" />
          </linearGradient>
          <linearGradient id="fjBoot" x1="0" y1="0" x2="0.7" y2="1">
            <stop offset="0" stopColor="#5c4327" />
            <stop offset="1" stopColor="#23150a" />
          </linearGradient>
          <linearGradient id="fjHat" x1="0.1" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor="#a68d5d" />
            <stop offset="1" stopColor="#5b4b2f" />
          </linearGradient>
          <linearGradient id="fjPlank" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#bd8b52" />
            <stop offset="1" stopColor="#7c5630" />
          </linearGradient>
          <linearGradient id="fjPlankFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7c5630" />
            <stop offset="1" stopColor="#4a331d" />
          </linearGradient>
          <linearGradient id="fjPiling" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#3a2718" />
            <stop offset="0.5" stopColor="#6d4c2d" />
            <stop offset="1" stopColor="#2e1f12" />
          </linearGradient>
          <linearGradient id="fjRodBlank" x1="0.1" y1="1" x2="1" y2="0.1">
            <stop offset="0" stopColor="#4a3320" />
            <stop offset="0.4" stopColor="#33383f" />
            <stop offset="1" stopColor="#101318" />
          </linearGradient>
          <linearGradient id="fjReel" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8b929b" />
            <stop offset="1" stopColor="#2b2f36" />
          </linearGradient>
          <clipPath id="fjWaterClip">
            <rect x="-60" y="180" width="520" height="220" />
          </clipPath>

          <linearGradient id="fjVest" x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0" stopColor="#7d8650" />
            <stop offset="0.6" stopColor="#5a6338" />
            <stop offset="1" stopColor="#3d4426" />
          </linearGradient>
          <linearGradient id="fjFace" x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0" stopColor="#e0ab82" />
            <stop offset="0.6" stopColor="#d39a70" />
            <stop offset="1" stopColor="#b17852" />
          </linearGradient>
          <linearGradient id="fjCap" x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor="#d27a3c" />
            <stop offset="1" stopColor="#8f4820" />
          </linearGradient>
        </defs>

        {/* ---- water reflection (clipped to below the waterline) ---- */}
        <g className="fj-rig__mirror" clipPath="url(#fjWaterClip)">
          <use href="#fjAngler" transform="matrix(1 0 0 -0.55 0 279)" />
          <rect x="52" y="180" width="20" height="86" rx="4" />
          <rect x="150" y="180" width="20" height="82" rx="4" />
        </g>

        {/* ---- dock ---- */}
        <ellipse className="fj-rig__dock-shadow" cx="150" cy="200" rx="150" ry="14" />
        <rect className="fj-rig__piling" x="52" y="168" width="20" height="132" rx="4" />
        <rect className="fj-rig__piling" x="150" y="174" width="20" height="126" rx="4" />
        <rect className="fj-rig__piling-wet" x="52" y="272" width="20" height="28" rx="4" />
        <rect className="fj-rig__piling-wet" x="150" y="276" width="20" height="24" rx="4" />

        <path className="fj-rig__deck" d="M-24 150 L238 136 L246 160 L-24 174 Z" />
        <path className="fj-rig__deck-face" d="M-24 174 L246 160 L246 182 L-24 196 Z" />
        <path className="fj-rig__deck-edge" d="M-24 150 L238 136" />
        <g className="fj-rig__grain">
          <path d="M-24 158 L242 143" />
          <path d="M-24 167 L244 152" />
          <path d="M22 151 L28 173" />
          <path d="M96 147 L104 169" />
          <path d="M170 141 L180 163" />
        </g>
        <g className="fj-rig__nails">
          <circle cx="26" cy="159" r="1.7" />
          <circle cx="26" cy="169" r="1.7" />
          <circle cx="100" cy="154" r="1.7" />
          <circle cx="100" cy="164" r="1.7" />
          <circle cx="176" cy="148" r="1.7" />
          <circle cx="176" cy="158" r="1.7" />
        </g>

        {/* ---- the angler: seated on the dock edge, rod in both hands ---- */}
        <ellipse className="fj-rig__sit-shadow" cx="132" cy="162" rx="30" ry="5" />
        <g id="fjAngler" className="fj-a">
          {/* far leg (behind), then near leg; shins hang over the dock face */}
          <path className="fj-a__leg fj-a__leg--far" d="M121 152 L158 151" />
          <path className="fj-a__shin fj-a__shin--far" d="M158 151 C160 162 161 178 161 194" />
          <path className="fj-a__boot fj-a__boot--far"
            d="M153 185 L168 185 L169 199 C176 199.5 182 202 182.5 207 L182.5 210 L153 210 Z" />
          <path className="fj-a__leg" d="M122 157 L167 158" />
          <path className="fj-a__shin" d="M167 158 C169 170 170 184 170.5 199" />
          <path className="fj-a__knee-hi" d="M160 152.5 C164 151.5 169 152 172 155" />
          <path className="fj-a__boot"
            d="M162 190 L178.5 190 L179.5 204 C187.5 204.5 194 207.5 194.5 213 L194.5 216.5 L162 216.5 Z" />
          <path className="fj-a__boot-sole" d="M161.5 214.5 H195 V218.5 H161.5 Z" />
          <path className="fj-a__boot-band" d="M162 194 H178.8" />

          {/* far arm, behind the torso — swings with the rod */}
          <g className="fj-a__rig">
            <path className="fj-a__arm fj-a__arm--far" d="M140 104 L157 125.5" />
            <path className="fj-a__fore fj-a__fore--far" d="M157 125.5 L177 136" />
          </g>

          {/* upper body: leans + breathes */}
          <g className="fj-a__upper">
            <g className="fj-a__breath">
              <path className="fj-a__vest"
                d="M113 160 C109 141 110 120 117 106 C121 99 128 95.5 136 95.5 C145 95.5 151 100.5 153 109 C155 120 154 138 150 152 L148 160 Z" />
              <path className="fj-a__vest-hi"
                d="M139 97.5 C146 99 150 104 151.5 111 C153 121 152.5 136 149.5 150 L144 151 C146 136 146.5 121 145 111 C144 105 142 100 139 97.5 Z" />
              <path className="fj-a__seam" d="M113 156 C125 158.6 138 158.6 149.5 155.5" />
              <path className="fj-a__pocket" d="M139.5 123 H150 V133.5 H139.5 Z" />
              <path className="fj-a__flap" d="M139 123 H150.6 L150 126.5 H139.6 Z" />
              <path className="fj-a__pocket" d="M137.5 139 H149 V150 H137.5 Z" />
              <path className="fj-a__flap" d="M137 139 H149.6 L149 142.5 H137.6 Z" />
              <path className="fj-a__zip" d="M146.8 101 C149 112 149.3 136 147.5 156" />

              {/* neck + shirt collar */}
              <path className="fj-a__neck" d="M131 85 L132.5 97 L143.5 97.5 L143 87 Z" />
              <path className="fj-a__collar" d="M129 95.5 L137 100.5 L145.5 95.5 L146.5 100 L137.5 105.5 L128.5 100.5 Z" />

              <g className="fj-a__head">
                <path className="fj-a__hair" d="M124.5 69 C123.5 75 124.5 80.5 128 84.5 L131.5 83 C129.5 79 129 74 130 69.5 Z" />
                <path className="fj-a__face"
                  d="M124 74 C123 66 128 61 136 61 C145 61 150 66 150 72 C150 73 151 74 152 76 L154.5 80 C154 81.5 152.5 82 151 82 L151 83.5 C151.5 85 150.5 86 150 86.5 C149.5 88.5 147 90 143 90 C137 90 131 88 128 84 C125 81 124 77 124 74 Z" />
                <path className="fj-a__face-shade"
                  d="M124.2 76 C124.8 81 127 85 131 88 C135 90 139 90.5 142 90 C136 88.5 131 85 128.5 80 Z" />
                <ellipse className="fj-a__cheek" cx="146.5" cy="80.5" rx="3.2" ry="2" />
                <path className="fj-a__beard"
                  d="M131 80 C133 86 138 89.4 144 89.6 C147.5 89.6 150 88 150.6 86 L150.2 84.6 C148 85.6 146 85.6 144 84.6 C141 83.2 138 82 135 79 Z" />
                <path className="fj-a__beard" d="M146.5 83.6 C148.8 82.4 151 82.4 152.2 83.3 L151.2 84.5 C149.6 84.1 148.3 84.1 146.8 84.8 Z" />
                <path className="fj-a__mouth" d="M147.2 85.4 C148.4 85.9 149.5 85.8 150.4 85.3" />
                <path className="fj-a__eye-white" d="M143.4 75.6 Q145.6 74 147.8 75.3 Q145.6 77 143.4 75.6 Z" />
                <circle className="fj-a__iris" cx="146.1" cy="75.5" r="1.15" />
                <path className="fj-a__lid" d="M143.2 75.4 Q145.6 73.6 148 75.1" />
                <path className="fj-a__brow" d="M142.3 72.4 Q145.6 70.8 149 72.1" />
                <path className="fj-a__nostril" d="M151.6 80.6 Q152.6 81.2 153.4 80.6" />
                <ellipse className="fj-a__ear" cx="133" cy="77" rx="3.2" ry="4.6" />
                <path className="fj-a__ear-in" d="M132.4 74.5 C134.4 75.5 134.6 78.5 133 80" />
                {/* baseball cap, brim towards the water */}
                <path className="fj-a__cap"
                  d="M123.5 72 C122 63 128 57.5 136.5 57.5 C145 57.5 151 62 151.5 70 C143 68.5 132 69 123.5 72 Z" />
                <path className="fj-a__cap-seam" d="M137 57.8 C139 62 140 66 140 69" />
                <path className="fj-a__cap-hi" d="M131 60 C135 58.6 141 58.8 145 61" />
                <path className="fj-a__brim"
                  d="M146.5 68.4 C153 67.3 160 68.2 164.5 70.8 C161 72.8 154 73.2 148.5 72.8 Z" />
                <path className="fj-a__brim-shadow" d="M147.5 72 L151.6 72.1 L152 74.2 C150 73.9 148.6 73.3 147.5 72 Z" />
              </g>
            </g>
          </g>

          {/* rod, hands and near arm — one rig that casts around the shoulder */}
          <g className="fj-a__rig">
            <path className="fj-rig__grip" d="M124.5 156.4 L186 136" />
            <circle className="fj-rig__butt" cx="124.5" cy="156.4" r="3.4" />
            <path className="fj-rig__seat" d="M153 146.6 L167 142" />
            <g className="fj-rig__reel-g">
              <path className="fj-rig__reel-foot" d="M160 144.5 L159 149" />
              <ellipse className="fj-rig__reel" cx="158.5" cy="155" rx="6.5" ry="7.8" />
              <path className="fj-rig__reel-spool" d="M155.5 148.5 a6.5 7.8 0 0 0 0 13" />
              <g className="fj-rig__crank">
                <path className="fj-rig__crank-arm" d="M158.5 155 L152 159.5" />
                <circle className="fj-rig__reel-knob" cx="152" cy="159.5" r="2.4" />
              </g>
            </g>
            <path className="fj-rig__rod" d="M184 136.5 Q 262 108 336 108" stroke="url(#fjRodBlank)" />
            <path className="fj-rig__rod-hl" d="M184 135.5 Q 262 107 336 107" />
            <path className="fj-rig__guides" d="M184 136.5 Q 262 108 336 108" />

            {/* far hand — fingers wrapped over the fore-grip */}
            <path className="fj-a__hand fj-a__hand--far"
              d="M173 133.5 C176 130.5 182 130.5 184.5 133.5 C186.5 136 185.6 140 182.5 141.4 C178.5 143 174 141.8 172.6 138.6 C172 136.8 172 135 173 133.5 Z" />
            <path className="fj-a__knuckle" d="M176 133 C177.6 134 178 135.6 177.4 137.2 M180 132.4 C181.6 133.4 182 135 181.4 136.6" />

            {/* near arm: sleeve, cuff, hand on the butt */}
            <g className="fj-a__near">
              <path className="fj-a__arm" d="M128 104 L124.5 131.5" />
              <path className="fj-a__fore" d="M124.5 131.5 L145 145.5" />
              <path className="fj-a__cuff" d="M141 142.8 L146.6 146.6" />
              <path className="fj-a__hand"
                d="M143 143.6 C146 141 152 141.5 154.5 144.5 C156.5 147 155.5 151 152 152.5 C148 154 143.5 152.5 142.5 149 C142 147 142 145 143 143.6 Z" />
              <path className="fj-a__thumb" d="M149.5 143 C152.5 141.8 155.5 142.2 157 143.8" />
              <path className="fj-a__knuckle" d="M146 145.6 C147.4 146.8 147.6 148.6 146.8 150.2 M150.2 145.2 C151.6 146.4 151.8 148.2 151 149.8" />
            </g>
          </g>
        </g>
      </svg>

      <div className="fj-rod__line" />
    </div>
  );
}
