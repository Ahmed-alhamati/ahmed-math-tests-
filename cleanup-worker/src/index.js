// Automatic data deletion has been disabled by project decision.
// Keep this Worker inert; do not delete student, exam, attempt, result, or access-code data.
export default {
  async scheduled() {
    return;
  }
};
