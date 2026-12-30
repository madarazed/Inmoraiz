/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const properties = app.findCollectionByNameOrId("properties");

  if (!properties.fields.getByName("location_country")) {
    properties.fields.add(new SelectField({
      name: "location_country",
      maxSelect: 1,
      values: ["CO", "US"]
    }));
  }

  if (!properties.fields.getByName("listing_type")) {
    properties.fields.add(new SelectField({
      name: "listing_type",
      maxSelect: 1,
      values: ["venta", "arriendo"]
    }));
  }

  const typeField = properties.fields.getByName("property_type");
  if (typeField && typeField.values.indexOf("Apartamento") === -1) {
    typeField.values = ["Casa", "Apartamento", "Lote", "Finca"];
  }

  app.save(properties);

  // Allow anonymous visitors to request a visit/reservation.
  const reservations = app.findCollectionByNameOrId("reservations");
  const resUser = reservations.fields.getByName("userId");
  if (resUser && resUser.required) {
    resUser.required = false;
    app.save(reservations);
  }
}, (app) => {
  const properties = app.findCollectionByNameOrId("properties");

  if (properties.fields.getByName("location_country")) {
    properties.fields.removeByName("location_country");
  }
  if (properties.fields.getByName("listing_type")) {
    properties.fields.removeByName("listing_type");
  }
  const typeField = properties.fields.getByName("property_type");
  if (typeField) {
    typeField.values = ["Casa", "Lote", "Finca"];
  }
  app.save(properties);

  const reservations = app.findCollectionByNameOrId("reservations");
  const resUser = reservations.fields.getByName("userId");
  if (resUser) {
    resUser.required = true;
    app.save(reservations);
  }
})
