module.exports = {
  isSupervisorRole(role) {
    return role === "admin" || role === "superadmin";
  },

  writeActivityLog(actor, action, entityType, entityId, summary, metadata) {
    try {
      const col = $app.findCollectionByNameOrId("activity_logs");
      const rec = new Record(col);
      rec.set("actor_id", actor ? actor.id : "system");
      rec.set("actor_name", actor ? (actor.getString("name") || actor.getString("email") || "Usuario") : "Sistema");
      rec.set("actor_role", actor ? (actor.getString("role") || "user") : "system");
      rec.set("action", action);
      rec.set("entity_type", entityType);
      rec.set("entity_id", entityId || "");
      rec.set("summary", String(summary || "").slice(0, 290));
      rec.set("metadata", metadata || {});
      $app.save(rec);
    } catch (err) {
      console.warn("activity_logs write skipped:", err);
    }
  },
};
