/** Predicate emitted by map-report for a declared geometry column in the source region. */
export function spatialFilter(field: string, gtype: 2001 | 2003) {
  const value = 'd.' + field;
  return `${value} is not null and ${value}.sdo_srid = 4326 and ${value}.sdo_gtype = ${gtype} and sdo_geom.validate_geometry_with_context(${value},0.005) = 'TRUE'`;
}
