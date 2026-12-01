// First launch: what the app is, in four lines, and two ways in.
import { wheel } from "@/lib/store";
import { ui } from "@/lib/ui";
import { pickBackup } from "@/lib/backup";
import { WheelMark } from "./Icons";
import { Cite } from "./bits";

export function Welcome() {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col items-center pt-6 text-center">
      <WheelMark size={92} />
      <p className="eyebrow m-0 mt-6">Kālacakra · कालचक्र</p>
      <h1 className="display m-0 mt-2 text-[40px] leading-[1.05]">The Wheel of Becoming</h1>
      <p className="m-0 mt-4 text-[16px] leading-relaxed text-text-2">
        As one acts, so one becomes <Cite id="BU_4.4.5" />. A daily tracker built on the Upanishads: keep small vows across the five sheaths of a person, string every hour of your day on one unbroken thread, see what you are becoming, and simulate where each path leads.
      </p>
      <ul className="m-0 mt-6 w-full list-none space-y-2.5 p-0 text-left">
        {[
          ["Today", "Set your saṅkalpa, keep your vows, log the good and the pleasant honestly."],
          ["The thread", "One tap says what you are doing now; the last thing ends as the next begins. Every minute is accounted for, and time on a vow keeps it."],
          ["The wheel", "Your day, the moon's fortnight, the sun's year and your life, in one picture."],
          ["Future", "Hundreds of simulated futures on three paths, and what-if branches of your own."],
          ["Sārathi", "An AI charioteer with any model you choose, grounded in the verses."],
        ].map(([t, d]) => (
          <li key={t} className="wh-row !items-start"><b className="w-[92px] flex-none text-[14px]">{t}</b><span className="text-[14px] text-text-2">{d}</span></li>
        ))}
      </ul>
      <div className="mt-7 flex w-full flex-col gap-2.5">
        <button className="btn btn-accent btn-lg w-full" onClick={() => { wheel.setProfile({ onboarded: true }); ui.go("vows"); }}>Choose my first vows</button>
        <button className="btn btn-lg w-full" onClick={() => { wheel.loadSample(); ui.go("now"); }}>Explore a sample life first</button>
        <button className="btn btn-ghost w-full" onClick={() => pickBackup(() => ui.go("now"))}>Restore from a backup (.sqlite)</button>
      </div>
      <p className="m-0 mt-5 text-[12.5px] text-text-4">Everything stays on this device, in a SQLite database you can export. Works offline. No account.</p>
    </div>
  );
}
