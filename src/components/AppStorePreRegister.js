import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, Check, Loader2 } from "lucide-react";
import { savePreRegistration } from "../firebase";

// Apple logo (Simple Icons, CC0)
export const AppleLogo = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
    <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
  </svg>
);

const SPARKS = [
  { x: -118, y: -70, d: 0.25, s: 14, g: "✦" },
  { x: 112, y: -84, d: 0.35, s: 12, g: "♥" },
  { x: -96, y: 22, d: 0.45, s: 10, g: "♥" },
  { x: 124, y: 6, d: 0.3, s: 16, g: "✦" },
  { x: -40, y: -112, d: 0.4, s: 10, g: "✦" },
  { x: 54, y: -118, d: 0.5, s: 11, g: "♥" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// WhatsApp country codes. India is the default. `re` checks the national number (digits only,
// without the country code or a leading trunk 0); stored as "+<dial><number>".
const COUNTRIES = [
  { id: "IN", name: "India", flag: "🇮🇳", dial: "91", re: /^[6-9]\d{9}$/ },
  { id: "BD", name: "Bangladesh", flag: "🇧🇩", dial: "880", re: /^1[3-9]\d{8}$/ },
  { id: "NP", name: "Nepal", flag: "🇳🇵", dial: "977", re: /^9\d{9}$/ },
  { id: "AE", name: "UAE", flag: "🇦🇪", dial: "971", re: /^5\d{8}$/ },
  { id: "SA", name: "Saudi Arabia", flag: "🇸🇦", dial: "966", re: /^5\d{8}$/ },
  { id: "QA", name: "Qatar", flag: "🇶🇦", dial: "974", re: /^\d{8}$/ },
  { id: "KW", name: "Kuwait", flag: "🇰🇼", dial: "965", re: /^\d{8}$/ },
  { id: "OM", name: "Oman", flag: "🇴🇲", dial: "968", re: /^\d{8}$/ },
  { id: "BH", name: "Bahrain", flag: "🇧🇭", dial: "973", re: /^\d{8}$/ },
  { id: "MY", name: "Malaysia", flag: "🇲🇾", dial: "60", re: /^1\d{8,9}$/ },
  { id: "SG", name: "Singapore", flag: "🇸🇬", dial: "65", re: /^[89]\d{7}$/ },
  { id: "GB", name: "United Kingdom", flag: "🇬🇧", dial: "44", re: /^7\d{9}$/ },
  { id: "US", name: "USA / Canada", flag: "🇺🇸", dial: "1", re: /^[2-9]\d{9}$/ },
  { id: "AU", name: "Australia", flag: "🇦🇺", dial: "61", re: /^4\d{8}$/ },
];
const byId = Object.fromEntries(COUNTRIES.map((c) => [c.id, c]));

/** Digits of the national number: drops a pasted "+<dial>" / "<dial>" prefix and a trunk 0. */
const nationalDigits = (raw, c) => {
  const d = raw.replace(/\D/g, "");
  if (d.startsWith(c.dial) && c.re.test(d.slice(c.dial.length))) return d.slice(c.dial.length);
  return d.replace(/^0+/, "");
};

// Where the visitor came from (e.g. ?utm_source=strangerdates), saved with the sign-up.
const sourceFromUrl = () => {
  try {
    const v = new URLSearchParams(window.location.search).get("utm_source") || "";
    return /^[a-z0-9_.-]{1,40}$/i.test(v) ? v.toLowerCase() : "";
  } catch {
    return "";
  }
};

const inputClass =
  "w-full h-12 px-4 rounded-2xl bg-white/[0.06] border border-white/10 text-base text-white placeholder:text-white/35 outline-none transition-colors focus:border-[#ff356e] focus:bg-white/[0.08]";

/* -------------------------------
   Pre-register form / success view
-------------------------------- */
const PreRegisterForm = ({ onClose }) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [country, setCountry] = useState("IN");
  const cc = byId[country];
  const [status, setStatus] = useState("idle"); // idle | saving | done
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    const cleanName = name.trim().replace(/\s+/g, " ");
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) return setError("Please enter your name.");
    if (cleanName.length > 80) return setError("That name is a bit long. Try a shorter one.");
    if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) return setError("Please enter a valid email address.");
    // Accept pasted numbers like "+91 98765-43210" or "098765 43210"
    const digits = nationalDigits(whatsapp, cc);
    if (!cc.re.test(digits)) return setError(`Please enter a valid ${cc.name} WhatsApp number.`);

    setError("");
    setStatus("saving");
    try {
      const source = sourceFromUrl();
      await savePreRegistration({
        name: cleanName,
        email: cleanEmail,
        whatsapp: `+${cc.dial}${digits}`,
        country: cc.id,
        ...(source ? { source } : {}),
      });
      setName(cleanName);
      setEmail(cleanEmail);
      setStatus("done");
    } catch (err) {
      setStatus("idle");
      setError(
        err?.message === "timeout"
          ? "Couldn't reach our servers. Check your connection and try again."
          : "Something went wrong. Please try again."
      );
    }
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {status !== "done" ? (
        <motion.form
          key="form"
          onSubmit={submit}
          noValidate
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="mt-5 flex flex-col gap-2.5 text-left"
        >
          <label htmlFor="prereg-name" className="sr-only">Your name</label>
          <input
            id="prereg-name"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={status === "saving"}
            className={inputClass}
          />
          <label htmlFor="prereg-email" className="sr-only">Email address</label>
          <input
            id="prereg-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Email address"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === "saving"}
            className={inputClass}
          />
          <label htmlFor="prereg-whatsapp" className="sr-only">WhatsApp number</label>
          <div className="flex gap-2">
            <label htmlFor="prereg-country" className="sr-only">Country code</label>
            <div className="relative shrink-0">
              {/* Native select: the phone's own picker, easy to use with one hand */}
              <select
                id="prereg-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                disabled={status === "saving"}
                className={`${inputClass} !w-[6.75rem] appearance-none pl-3 pr-7 cursor-pointer !text-transparent`}
              >
                {COUNTRIES.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#141014] text-white">
                    {c.flag} +{c.dial} {c.name}
                  </option>
                ))}
              </select>
              {/* Closed select shows just the flag and code */}
              <span className="pointer-events-none absolute inset-y-0 left-0 right-6 flex items-center gap-1.5 pl-3 text-base text-white">
                <span>{cc.flag}</span>
                <span className="text-white/80">+{cc.dial}</span>
              </span>
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/50">▼</span>
            </div>
            <input
              id="prereg-whatsapp"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="WhatsApp number"
              maxLength={18}
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              disabled={status === "saving"}
              className={`${inputClass} min-w-0 flex-1`}
            />
          </div>

          <AnimatePresence>
            {error && (
              <motion.p
                role="alert"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="px-1 text-[13px] font-medium text-[#ff7a9a]"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>

          <motion.button
            type="submit"
            whileTap={{ scale: 0.97 }}
            disabled={status === "saving"}
            className="mt-1.5 h-12 w-full rounded-full hero-bg text-white font-bold text-[15px] flex items-center justify-center gap-2 disabled:opacity-80"
          >
            {status === "saving" ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Saving…
              </>
            ) : (
              "Pre-register"
            )}
          </motion.button>
          <p className="text-center text-[11px] text-white/40">
            We'll only contact you about the iOS launch.
          </p>
        </motion.form>
      ) : (
        <motion.div
          key="done"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="mt-5 flex flex-col items-center"
          role="status"
        >
          <motion.div
            initial={{ scale: 0, rotate: -45 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 14, delay: 0.1 }}
            className="w-14 h-14 rounded-full hero-bg flex items-center justify-center"
          >
            <Check size={28} strokeWidth={3} className="text-white" />
          </motion.div>
          <p className="mt-4 text-lg font-extrabold text-white">You're on the list! 💞</p>
          <p className="mt-1.5 text-sm leading-relaxed text-white/65">
            Thanks {name.split(" ")[0]}! We'll email{" "}
            <span className="text-white font-semibold break-all">{email}</span> the moment
            SecondDate lands on the App Store.
          </p>
          <button
            onClick={onClose}
            className="mt-5 h-12 w-full rounded-full bg-white text-[#111] font-bold text-[15px]"
          >
            Done
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* -------------------------------
   Popup (portalled to <body> so no transformed ancestor can trap position: fixed)
-------------------------------- */
const PreRegisterModal = ({ open, onClose }) => {
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        // Scrollable overlay so the card stays reachable when the phone keyboard is open
        <div className="fixed inset-0 z-[200] overflow-y-auto" data-lenis-prevent>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-black/60 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <div className="relative min-h-full flex items-center justify-center p-4 sm:p-5 pointer-events-none">
            {/* Card */}
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="prereg-title"
              initial={{ opacity: 0, scale: 0.85, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              className="relative w-full max-w-[360px] rounded-[28px] overflow-hidden bg-[#141014] border border-white/10 text-center pointer-events-auto"
            >
              {/* Brand gradient header */}
              <div className="relative h-32 sm:h-40 hero-bg flex items-center justify-center overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(255,255,255,0.35),transparent_60%)]" />

                {SPARKS.map((p, i) => (
                  <motion.span
                    key={i}
                    className="absolute text-white/80"
                    style={{ fontSize: p.s }}
                    initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
                    animate={{ x: p.x, y: p.y, opacity: [0, 1, 0.7], scale: 1 }}
                    transition={{ duration: 0.9, delay: p.d, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {p.g}
                  </motion.span>
                ))}

                {/* Apple badge */}
                <motion.div
                  initial={{ scale: 0, rotate: -30 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.1 }}
                  className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-[20px] sm:rounded-[22px] bg-white flex items-center justify-center"
                >
                  <motion.div
                    animate={{ rotate: [0, -8, 8, -4, 0] }}
                    transition={{ duration: 1.2, delay: 0.7, repeat: Infinity, repeatDelay: 2.2 }}
                  >
                    <AppleLogo className="w-8 h-8 sm:w-10 sm:h-10 text-[#111]" />
                  </motion.div>
                </motion.div>

                <button
                  ref={closeRef}
                  onClick={onClose}
                  aria-label="Close"
                  className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/20 hover:bg-black/30 text-white flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div className="px-5 sm:px-6 pt-6 pb-5 sm:pb-6">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ff356e]/15 text-[#ff7a9a] text-[11px] font-bold tracking-[0.14em] uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ff356e] animate-pulse" />
                  Coming soon
                </span>
                <h3 id="prereg-title" className="mt-3 text-[length:clamp(1.3rem,6.2vw,1.5rem)] leading-tight font-black tracking-tight text-white">
                  SecondDate for iPhone
                </h3>
                <p className="mt-1.5 text-sm text-white/60">
                  Pre-register and be the first to know when we launch.
                </p>

                <PreRegisterForm onClose={onClose} />
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

/* -------------------------------
   App Store button (opens the pre-register popup)
-------------------------------- */
const AppStorePreRegister = ({ className = "" }) => {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  // Links like seconddate.in/?prereg=ios (from StrangerDates on iPhone) open the form right away.
  // The flag is then dropped from the address so a refresh or a shared link doesn't reopen it.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("prereg") !== "ios") return;
    setOpen(true);
    url.searchParams.delete("prereg");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);

  return (
    <>
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen(true)}
        className={`relative inline-flex items-center justify-center gap-3 bg-[#111] text-white rounded-full font-bold transform-gpu will-change-transform ${className}`}
      >
        <AppleLogo className="h-6 md:h-7 w-6 md:w-7 short:h-5 short:w-5 -mt-0.5" />
        Pre-register
      </motion.button>
      <PreRegisterModal open={open} onClose={close} />
    </>
  );
};

export default AppStorePreRegister;
