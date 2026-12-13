import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);

// packages/core/src/map-geometry.ts
function spatialFilter(field, gtype) {
  const value = "d." + field;
  return `${value} is not null and ${value}.sdo_srid = 4326 and ${value}.sdo_gtype = ${gtype} and sdo_geom.validate_geometry_with_context(${value},0.005) = 'TRUE'`;
}

export {
  spatialFilter
};
