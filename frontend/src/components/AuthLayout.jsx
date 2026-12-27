import { createPortal } from "react-dom";
import "./AuthLayout.css";

const LINES = ["function crackIt(you) {", "  practice(you);", "  solve(you);", "  return 'Selected';", "}"];

// decorative preview of what the app does
function Showcase() {
  return (
    <div className="gauth-show" aria-hidden="true">
      <div className="gauth-card gauth-code">
        <div className="gauth-dots"><i /><i /><i /></div>
        {LINES.map((line, i) => (
          <code key={line} style={{ animationDelay: `${i * 0.5}s` }}>{line}</code>
        ))}
      </div>
      <div className="gauth-card gauth-chip gauth-chip-a"><b />Proctored assessments</div>
      <div className="gauth-card gauth-chip gauth-chip-b"><b />Live interviews</div>
    </div>
  );
}

function AuthLayout({ title, subtitle, children }) {
  // rendered on <body> so the app's glass boxes cannot trap or clip it
  return createPortal(
    <div className="gauth">
      <section className="gauth-art">
        <div className="gauth-welcome">
          <p>PARIKSHA</p>
          <h1>Let’s crack it.</h1>
          <span>Assessments and interviews in one place.</span>
        </div>
        <Showcase />
      </section>

      <section className="gauth-side">
        <div className="gauth-box">
          <h2>{title}</h2>
          <p className="gauth-sub">{subtitle}</p>
          {children}
        </div>
      </section>
    </div>,
    document.body
  );
}

export default AuthLayout;