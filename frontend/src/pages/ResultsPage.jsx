import Results from "./Results";
import TeacherResults from "./TeacherResults";

// teachers and students share the /results address
function ResultsPage() {
  let role;
  try {
    role = JSON.parse(localStorage.getItem("user"))?.role;
  } catch {
    role = null;
  }

  return role === "admin" || role === "interviewer" ? <TeacherResults /> : <Results />;
}

export default ResultsPage;