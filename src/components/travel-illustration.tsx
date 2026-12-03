import { MapPin, Compass, Route, UsersRound, Ticket, Wallet } from "lucide-react";

/** Decorative artwork shared by covers, onboarding and empty states. */
export function TravelIllustration({ variant = "landscape", className = "" }: { variant?: "landscape" | "map" | "plan" | "travelers" | "bookings" | "budget"; className?: string }) {
  return <span className={`travel-illustration travel-illustration--${variant} ${className}`} aria-hidden="true">
    <svg viewBox="0 0 400 230" fill="none" focusable="false">
      <path d="M0 180C70 144 106 200 184 158C259 118 309 174 400 129V230H0Z" fill="var(--illustration-sage)" />
      <path d="M0 211C81 165 139 231 218 185C293 141 338 209 400 170V230H0Z" fill="var(--illustration-blue)" />
      <circle cx="320" cy="48" r="27" fill="var(--illustration-sun)" />
      <path d="M18 76C69 45 104 83 150 52M266 105C302 84 347 117 382 95M12 116C51 93 83 121 114 101" stroke="var(--illustration-line)" strokeWidth="1.2" strokeLinecap="round" />
      {(variant === "landscape" || variant === "map" || variant === "plan") && <g transform="rotate(-9 190 120)">
        <path d="M91 55L155 40L225 57L294 42V176L227 191L157 174L91 190Z" fill="var(--card)" stroke="var(--illustration-line)" strokeWidth="1.5" />
        <path d="M155 40V174M225 57L227 191" stroke="var(--border)" strokeWidth="1.5" />
        <path d="M104 157L141 122L169 139L213 95L263 115L282 76" stroke="var(--primary)" strokeWidth="3" strokeDasharray="5 7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M103 83L136 72M240 153L276 144M174 74L208 82M109 175L137 166" stroke="var(--illustration-line)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="141" cy="122" r="6" fill="var(--card)" stroke="var(--primary)" strokeWidth="2.5" />
        <circle cx="263" cy="115" r="6" fill="var(--primary)" />
      </g>}
      {variant === "plan" && <g transform="rotate(8 282 139)"><rect x="247" y="98" width="88" height="108" rx="8" fill="var(--card)" stroke="var(--illustration-line)" strokeWidth="1.5" /><path d="M262 120H319M262 140H305M262 160H319M262 180H291" stroke="var(--border)" strokeWidth="4" strokeLinecap="round" /></g>}
      {variant === "travelers" && <g stroke="var(--illustration-line)" strokeWidth="1.5"><path d="M80 186C80 145 108 124 138 124C168 124 193 145 193 186" fill="var(--illustration-sun)"/><circle cx="138" cy="94" r="30" fill="var(--card)"/><path d="M210 186C210 151 231 134 260 134C289 134 314 151 314 186" fill="var(--card)"/><circle cx="260" cy="105" r="26" fill="var(--illustration-sage)"/><path d="M145 186C145 143 170 119 201 119C232 119 256 143 256 186" fill="var(--card)"/><circle cx="201" cy="82" r="34" fill="var(--illustration-blue)"/></g>}
      {variant === "bookings" && <g transform="rotate(-9 200 115)" stroke="var(--illustration-line)" strokeWidth="1.5"><rect x="95" y="55" width="215" height="136" rx="12" fill="var(--card)"/><path d="M246 55V191" strokeDasharray="4 5"/><path d="M117 83H215M117 103H181M117 166H206" stroke="var(--border)" strokeWidth="5" strokeLinecap="round"/><path d="M118 137H157" stroke="var(--primary)" strokeWidth="9" strokeLinecap="round"/><path d="M264 82V160M272 82V160M283 82V160" stroke="var(--illustration-blue)" strokeWidth="4"/></g>}
      {variant === "budget" && <g stroke="var(--illustration-line)" strokeWidth="1.5"><rect x="126" y="40" width="145" height="160" rx="10" fill="var(--card)" transform="rotate(-7 200 120)"/><path d="M151 77H239M151 101H212M151 126H233M151 151H219" stroke="var(--border)" strokeWidth="5" strokeLinecap="round"/><path d="M152 176H209" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round"/><ellipse cx="294" cy="180" rx="31" ry="12" fill="var(--illustration-sun)"/><path d="M263 164V180C263 196 325 196 325 180V164" fill="var(--illustration-sun)"/><ellipse cx="294" cy="164" rx="31" ry="12" fill="var(--card)"/></g>}
    </svg>
    <span className="travel-illustration-pin"><MapPin size={24} strokeWidth={1.6} /></span>
    <span className="travel-illustration-seal">{variant === "travelers" ? <UsersRound size={23} strokeWidth={1.5} /> : variant === "bookings" ? <Ticket size={23} strokeWidth={1.5} /> : variant === "budget" ? <Wallet size={23} strokeWidth={1.5} /> : variant === "plan" ? <Route size={23} strokeWidth={1.5} /> : <Compass size={25} strokeWidth={1.5} />}</span>
  </span>;
}
