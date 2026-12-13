CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE IF NOT EXISTS sky (
 id text PRIMARY KEY, keywords text NOT NULL, kind text,
 pc double precision, mass double precision, r double precision,
 spec text, mag double precision, ra double precision, dec double precision,
 obj jsonb NOT NULL, pos geometry(PointZ,0) GENERATED ALWAYS AS (
 ST_MakePoint(pc*cos(radians(dec))*cos(radians(ra)),pc*sin(radians(dec)),-pc*cos(radians(dec))*sin(radians(ra)))) STORED
);
CREATE INDEX IF NOT EXISTS sky_nd ON sky USING gist(pos gist_geometry_ops_nd);
CREATE INDEX IF NOT EXISTS sky_type ON sky(kind,pc);
