/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  // Payments: only superusers (apps/api backend) may create, update, or delete payment records.
  const payments = app.findCollectionByNameOrId("payments");
  payments.createRule = null;
  payments.updateRule = null;
  payments.deleteRule = "@request.auth.id != \"\" && @request.auth.role = 'admin'";
  payments.listRule = "@request.auth.id != \"\" && (userId = @request.auth.id || @request.auth.role = 'admin')";
  payments.viewRule = "@request.auth.id != \"\" && (userId = @request.auth.id || @request.auth.role = 'admin')";
  app.save(payments);

  // Reservations: anonymous creation allowed (status forced to 'pending' via hook),
  // but listing/viewing requires authentication.
  const reservations = app.findCollectionByNameOrId("reservations");
  reservations.listRule = "@request.auth.id != \"\" && (userId = @request.auth.id || @request.auth.role = 'admin')";
  reservations.viewRule = "@request.auth.id != \"\" && (userId = @request.auth.id || @request.auth.role = 'admin')";
  reservations.updateRule = "@request.auth.id != \"\" && @request.auth.role = 'admin'";
  reservations.deleteRule = "@request.auth.id != \"\" && (userId = @request.auth.id || @request.auth.role = 'admin')";
  app.save(reservations);

  // Properties: require non-empty auth id on write operations.
  const properties = app.findCollectionByNameOrId("properties");
  properties.createRule = "@request.auth.id != \"\"";
  properties.updateRule = "@request.auth.id != \"\" && (userId = @request.auth.id || @request.auth.role = 'admin')";
  properties.deleteRule = "@request.auth.id != \"\" && (userId = @request.auth.id || @request.auth.role = 'admin')";
  app.save(properties);
}, (app) => {
  const payments = app.findCollectionByNameOrId("payments");
  payments.createRule = "@request.auth.id != \"\"";
  payments.updateRule = "@request.auth.role = 'admin'";
  payments.deleteRule = "userId = @request.auth.id || @request.auth.role = 'admin'";
  payments.listRule = "userId = @request.auth.id || @request.auth.role = 'admin'";
  payments.viewRule = "userId = @request.auth.id || @request.auth.role = 'admin'";
  app.save(payments);

  const reservations = app.findCollectionByNameOrId("reservations");
  reservations.listRule = "userId = @request.auth.id || @request.auth.role = 'admin'";
  reservations.viewRule = "userId = @request.auth.id || @request.auth.role = 'admin'";
  reservations.updateRule = "@request.auth.role = 'admin'";
  reservations.deleteRule = "userId = @request.auth.id || @request.auth.role = 'admin'";
  app.save(reservations);
});
