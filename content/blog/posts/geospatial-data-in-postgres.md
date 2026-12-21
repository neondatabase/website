---
title: 'Geospatial Data in Postgres'
description: 'How geographic features are modeled, stored, and indexed in Postgres, and what Postgres 19 and PostGIS 3.7.0 change for anyone working with spatial data.'
excerpt: >-
  Rows and columns work fine until you need to put your data on a map. Standard
  scalar columns sort cleanly in a B-tree index, while geospatial data
  represents points, lines, and polygons in multi-dimensional space tied to
  locations on Earth.
date: '2026-12-21T12:00:00'
category: postgres
categories:
  - postgres
authors:
  - savannah-longoria
cover:
  image: >-
    https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/cover.jpg
  alt: 'Geospatial Data in Postgres: PostGIS 3.7.0 and Postgres 19 for spatial workloads'
isFeatured: false
seo:
  title: 'Geospatial data in Postgres 19 and PostGIS 3.7 - Neon'
  description: >-
    How PostGIS stores and indexes spatial data in Postgres, plus REPACK, lz4
    TOAST, and the new PostGIS 3.7.0 SQL functions for networks, curves, and 3D.
  keywords: []
  noindex: false
  ogTitle: 'Geospatial Data in Postgres - Neon'
  ogDescription: >-
    How PostGIS stores and indexes spatial data in Postgres, plus REPACK, lz4
    TOAST, and the new PostGIS 3.7.0 SQL functions for networks, curves, and 3D.
  image: >-
    https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/social.jpg
---

Rows and columns work fine until you need to put your data on a map. Standard scalar columns sort cleanly in a B-tree index, while geospatial data, or geodata, represents points, lines, and polygons in multi-dimensional space tied to locations on Earth. Postgres handles this natively through custom data types and GiST indexes, letting extensions like PostGIS store and query spatial relationships alongside the rest of your data.

Extensibility is a big part of why people adopt Postgres and why it has grown so much over the past 30 years. Instead of waiting on a single vendor or maintaining a custom fork, developers can build specialized engines directly on top of Postgres and keep everything inside SQL.

You can see this in the origin story of PostGIS. In 2001, rather than pay roughly a quarter million dollars for Oracle 8i Spatial licensing, a small team used Postgres's custom types and GiST indexes to build a working spatial extension in about two months without touching Postgres core ([Postgres.FM](https://postgres.fm/episodes/postgis)).

In this blog post, I cover how geographic features are modeled, stored, and indexed in Postgres, then look at what Postgres 19 and PostGIS 3.7.0 change for anyone working with spatial data. Postgres 19 fixes long-standing operational and performance pain points for spatial tables, and PostGIS 3.7.0 speeds up proximity queries while moving more spatial analysis directly into SQL.

<YoutubeIframe embedId="B3RWqWvH6ec" isDocPost={false} />

## Modeling geographic features in Postgres

Geographic features represent anything in the real world with a location, modeled as either discrete entities or continuous space.

- **Entities (vector data):** Discrete objects with defined boundaries, stored as coordinates and shapes using geometry subtypes. A coffee shop is a `POINT`, a road is a `LINESTRING`, a city parcel is a `POLYGON`, and an archipelago is a `MULTIPOLYGON`.
- **Space (raster data):** Continuous measurements spread across a grid of cells, such as elevation, temperature, or satellite imagery, stored as a `raster` type via the `postgis_raster` extension.

![Vector entities (POINT, LINESTRING, POLYGON, MULTIPOLYGON) next to raster grids for imagery, temperature, and elevation](https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/diagram-vector-vs-raster.png)

Postgres ships built-in geometric types (`point`, `line`, `box`, `polygon`, `circle`), which can make adding an extension seem redundant at first. However, those native types only handle 2D flat shapes with no concept of Earth's curvature, map projections, or standard GIS formats.

Real geospatial workloads use [PostGIS](/docs/extensions/postgis), which implements the Open Geospatial Consortium (OGC) Simple Features specification, adds raster (`postgis_raster`) and 3D (`postgis_sfcgal`) support through companion extensions, and ships hundreds of spatial SQL functions.

## Coordinate systems, geometry, and geography

A pair of coordinates does not mean much on its own until you know which map projection and unit of measurement it uses. PostGIS tracks this with a Spatial Reference Identifier (SRID). The most common one is SRID 4326 (WGS 84), the longitude and latitude system used by GPS. Projected coordinate systems, like UTM zones, flatten a region of the Earth onto a plane so distances can be measured directly in meters.

PostGIS gives you two main vector types:

- **`geometry`:** Treats coordinates as points on a flat 2D plane. Planar math is fast and supports the full catalog of PostGIS functions, so `geometry` is the default choice for regional data in a projected coordinate system or heavy spatial analysis.
- **`geography`:** Treats coordinates as points on a curved Earth (a spheroid). Distance and area calculations return meters and stay accurate across long distances, at the cost of slower math and a smaller set of supported functions.

![geography measures meters on a curved Earth; geometry does fast planar math on a flat plane](https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/diagram-geography-vs-geometry.png)

PostGIS follows mathematical (X,Y) axis order, so coordinates are entered as (longitude, latitude), not (latitude, longitude). Swapping those two values is one of the easiest ways to put an address in the wrong hemisphere.

## Storage, TOAST, and GiST indexes

How Postgres lays out and indexes spatial rows explains why spatial tables hit different bottlenecks than ordinary tables.

- **Bounding-box indexing with GiST:** A standard B-tree index requires a single linear sort order, which breaks down in two or more dimensions. PostGIS indexes geometries with a Generalized Search Tree (GiST) using an R-tree layout. Instead of indexing every vertex of a complex polygon, the GiST index stores each shape's minimum bounding box. When you run a spatial filter, Postgres uses the index to eliminate shapes whose bounding boxes cannot match, then runs the exact geometry math only on the remaining candidates.
- **Heap locality:** Rows are inserted into Postgres heap pages in write order, not geographic order. Two places on the same block can sit on completely different disk pages, forcing extra random I/O during map or neighborhood queries. Clustering a table on its GiST index reorders the heap so nearby locations live on the same pages.
- **TOAST for large spatial values:** Postgres pages are 8 KB by default, and a row cannot span pages. TOAST processing normally starts when a row exceeds roughly 2 KB. PostGIS `geometry` uses `MAIN` storage by default, so Postgres first tries to compress the geometry inline and moves it to the associated TOAST table only as a last resort if the row remains too large. PostGIS `raster` uses `EXTENDED` storage, which also permits compressed, out-of-line storage. Once stored out of line, a value is divided into chunks of at most roughly 2 KB by default.

## What Postgres 19 changes for PostGIS

Postgres 19 (released November 19, 2026) directly addresses several operational and performance limits that spatial workloads have worked around for years.

### Online spatial clustering with REPACK (CONCURRENTLY)

Clustering a spatial table on its GiST index (`CLUSTER tbl USING geom_gist_idx`) is a classic PostGIS optimization so geographically nearby rows live on the same heap pages. Historically, `CLUSTER` held an `ACCESS EXCLUSIVE` lock for the entire rewrite, blocking reads and writes.

Postgres 19 replaces `CLUSTER` and `VACUUM FULL` under the new `REPACK` command and adds `CONCURRENTLY`. Running `REPACK (CONCURRENTLY) tbl USING INDEX geom_gist_idx` rewrites the table via an index scan on GiST under a `SHARE UPDATE EXCLUSIVE` lock, captures concurrent writes using logical decoding, and only takes a brief `ACCESS EXCLUSIVE` lock at the end to swap the table and index files.

Plan around these limits before running `REPACK (CONCURRENTLY)` in production:

- The table needs a primary key or an index-based replica identity.
- Partitioned parent tables, `UNLOGGED` tables, and transaction blocks are not supported (you can still run `REPACK (CONCURRENTLY)` on individual partitions).
- It is not MVCC-safe for snapshots opened before repacking started; after commit, the table appears empty to those older transactions.
- Rows inserted after repacking starts are not ordered by the index.

### lz4 TOAST compression by default

Large polygons, `MULTIPOLYGON`s, and rasters live in TOAST. In builds compiled with LZ4 support, Postgres 19 changes `default_toast_compression` from `pglz` to `lz4`, speeding up bulk geometry loads and decompression out of the box.

Existing `pglz`-compressed geometries stay `pglz` even after `REPACK` or `VACUUM FULL`. They only switch to `lz4` when the value is rewritten or recomputed.

### JIT disabled by default

In Postgres 12 through 18, `jit` defaulted to `on`. Spatial queries with expensive `ST_*` calls often produce high cost estimates, which triggered LLVM JIT compilation even when compiling took longer than running the query. Setting `jit = off` by default removes one of the most common PostGIS performance traps.

### Plan stability with pg_plan_advice and pg_stash_advice

Spatial selectivity estimates are hard for the query planner to get right, which can cause sudden plan regressions after an `ANALYZE`. Postgres 19 ships two core modules: `pg_plan_advice` generates and enforces plan constraints (`EXPLAIN (PLAN_ADVICE)`), and `pg_stash_advice` attaches that advice to a query ID automatically so you can stabilize a plan without changing application SQL.

### Direct GeoJSON exports with COPY TO ... (FORMAT json)

`COPY TO` now supports `FORMAT json` for newline-delimited JSON and `FORCE_ARRAY` for a single JSON array. Pairing `COPY TO` with `ST_AsGeoJSON(geom)::json` lets you stream newline-delimited GeoJSON Features (GeoJSONL) straight out of Postgres without wrapper scripts:

```sql
COPY (
  SELECT
    'Feature'::text AS type,
    id,
    ST_AsGeoJSON(geom)::json AS geometry,
    json_build_object('name', name) AS properties
  FROM places
) TO STDOUT (FORMAT json);
```

Add `FORCE_ARRAY` if your consumer expects a single JSON array of features instead of one feature per line.

<figure>
<video autoPlay muted loop playsInline width="708" height="355" aria-label="COPY TO with FORMAT json writes one JSON row per line, and FORCE_ARRAY wraps the rows in a single array that a web map loads without a wrapper script">
<source src="https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/diagram-copy-to-format-json.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/diagram-copy-to-format-json.mp4" type="video/mp4" />
</video>
<figcaption>Map data <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></figcaption>
</figure>

### Maintenance, I/O profiling, and aggregate groundwork

Three lower-level Postgres 19 additions also help busy spatial databases:

- **Parallel autovacuum for indexes and AIO worker auto-scaling:** `autovacuum_max_parallel_workers` (and per-table `autovacuum_parallel_workers`) lets autovacuum vacuum multiple indexes in parallel on write-heavy spatial tables. For asynchronous I/O, `io_method = worker` now scales workers automatically via `io_min_workers` and `io_max_workers` (replacing `io_workers`), and `EXPLAIN (ANALYZE, IO)` exposes asynchronous I/O activity when profiling large spatial scans.
- **CREATE AGGREGATE ... SUPPORT:** Extensions can now attach planner support functions to custom aggregates. PostGIS does not use this yet, but it creates the hook needed for future plan-time optimizations on spatial aggregates like `ST_Union` and `ST_Collect`.

## What PostGIS 3.7.0 adds

[PostGIS 3.7.0](https://postgis.net/2026/10/PostGIS-3.7.0/) (released October 30, 2026) is the first release supporting Postgres 19, dropping Postgres 12 and 13 along with GEOS versions older than 3.10. Alongside Postgres 19 compatibility, it speeds up proximity lookups and brings more analytical, curve, and 3D workflows directly into SQL.

### Faster ST_DWithin on large geometries

For 2D `geometry` values, `ST_DWithin` now uses `GEOSPreparedDistanceWithin` and prepared-geometry caching whenever at least one operand is larger than 1 KB and appears repeatedly, such as a polygon literal or the outer side of a nested-loop proximity join. Previously, `ST_DWithin` fell back to brute-force distance checks on every pair. This optimization applies to `geometry` (not `geography`), where complex polygons and long linestrings benefit most.

In the Seattle demo, a proximity join finds coffee shops within one mile of a neighborhood boundary. Each neighborhood polygon on the outer side of the join is now prepared once instead of re-measured for every shop. With `geom` stored in a projected SRID measured in meters, 1609 is one mile:

```sql
SELECT s.*
FROM coffee_shops s
JOIN neighborhoods n
  ON ST_DWithin(s.geom, n.geom, 1609);
```

<figure>
<video autoPlay muted loop playsInline width="708" height="355" aria-label="ST_DWithin prepares a large 2D neighborhood polygon once and caches it while checking nearby coffee shops">
<source src="https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/diagram-st-dwithin-prepared-geometry.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/diagram-st-dwithin-prepared-geometry.mp4" type="video/mp4" />
</video>
<figcaption>Map data <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></figcaption>
</figure>

### Minimum spanning trees in SQL with ST_MinimumSpanningTree

`ST_MinimumSpanningTree` (requires GEOS 3.15+) runs as a SQL window function over `LINESTRING` geometries and flags the lowest-cost set of edges connecting a graph. Each row gets a `tree_id` (or a separate ID per component in a disconnected forest), and excluded edges return 0. Instead of pulling network geometries into Python or an external graph library, you can compute the optimal network inside SQL.

Across 18 candidate fiber links totaling 47.0 km between Seattle neighborhoods, filtering on `tree_id > 0` selects the 9 optimal links at 17.5 km, cutting total cable length by 63%.

```sql
SELECT * FROM (
  SELECT id, geom,
    ST_MinimumSpanningTree(geom) OVER (ORDER BY id) AS tree_id
  FROM seattle_fiber_links
) t
WHERE tree_id > 0;
```

### Vertex-accurate smoothing with ST_CatmullRomSmoothing

`ST_CatmullRomSmoothing(geom, nSegments = 5)` smooths lines and polygons (with at least 4 vertices) using an interpolating Catmull-Rom spline that passes through every original vertex. Existing `ST_ChaikinSmoothing` works by cutting corners, which rounds off turns and shifts the line away from the original coordinates.

On the Seattle waterfront route from Alki Point to Olympic Sculpture Park, `ST_ChaikinSmoothing` shifts 6 of 8 original vertices by up to 461 meters, while `ST_CatmullRomSmoothing` preserves all 8 original vertices with 0 meters of drift. The demo runs Chaikin with 3 iterations and Catmull-Rom with 16 segments per span:

```sql
SELECT ST_ChaikinSmoothing(geom, 3) FROM seattle_waterfront_route;

SELECT ST_CatmullRomSmoothing(geom, 16) FROM seattle_waterfront_route;
```

<figure>
<video autoPlay muted loop playsInline width="708" height="355" aria-label="ST_ChaikinSmoothing shifts 6 of 8 waterfront vertices by up to 461 m, while ST_CatmullRomSmoothing keeps all 8 with 0 m drift">
<source src="https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/diagram-catmullrom-vs-chaikin.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/diagram-catmullrom-vs-chaikin.mp4" type="video/mp4" />
</video>
<figcaption>Map data <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></figcaption>
</figure>

### Unique coverage boundaries with ST_CoverageEdges

`ST_CoverageEdges` (requires GEOS 3.15+) takes a polygonal coverage (as a `GEOMETRYCOLLECTION` or `geometry[]` array) and returns a `MultiLineString` of unique edges, completing the `ST_CoverageClean` and `ST_CoverageSimplify` workflow. Passing `0` returns all unique edges once without duplicating shared borders between neighboring polygons, `1` returns exterior edges only, and `2` returns shared interior edges only.

Across 9 adjacent Seattle neighborhoods, aggregating the polygons and calling `ST_CoverageEdges(array_agg(geom), 0)` returns 21 unique edges with zero duplicate boundaries.

```sql
SELECT ST_CoverageEdges(array_agg(geom), 0) AS edges
FROM seattle_neighborhoods;
```

### Native NURBS curves and curved polygon rings

Core PostGIS 3.7.0 adds `NURBSCurve` support (`ST_MakeNurbsCurve`) and extends `ST_MakePolygon` to accept closed curved rings (`CircularString`, `CompoundCurve`, and `NURBSCurve`) as outer shells or holes, returning a `CurvePolygon`.

### 3D roofs and polygon repair with SFCGAL 2.3+

Pairing PostGIS 3.7.0 with `postgis_sfcgal` and SFCGAL 2.3+ adds `CG_PolygonRepair`, a boundary-projection overload for `CG_ApproximateMedialAxis`, and a family of 3D roof generation functions (`CG_GenerateRoof` plus dedicated helpers for each style).

With `CG_GenerateRoof`, a single query converts 2D building footprint polygons on a Ballard block into 3D `PolyhedralSurface Z` geometries across `HIPPED`, `GABLE`, `SKILLION`, and `FLAT` roof types, without exporting footprints to an external 3D or CAD tool. Each building row stores its own `roof_type`:

```sql
SELECT CG_GenerateRoof(
  footprint,
  roof_type,  -- 'HIPPED', 'GABLE', 'SKILLION', or 'FLAT'
  3.5,        -- roof height (m)
  30.0,       -- slope angle (degrees)
  0           -- primary edge index
) AS roof_3d
FROM seattle_buildings;
```

<figure>
<video autoPlay muted loop playsInline width="708" height="355" aria-label="CG_GenerateRoof turns five Ballard footprints into hipped, gable, skillion, and flat 3D roofs returned as PolyhedralSurface Z">
<source src="https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/diagram-cg-generateroof-ballard.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/geospatial-data-in-postgres/diagram-cg-generateroof-ballard.mp4?v=1" type="video/mp4" />
</video>
<figcaption>Map data <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></figcaption>
</figure>

## Next steps

You can try Postgres 19 and PostGIS 3.7.0 today with Lakebase Postgres, whether you create a project on Neon or on Databricks. Pick Postgres 19 when you create the project, then enable the extensions:

```sql
CREATE EXTENSION postgis;
CREATE EXTENSION postgis_sfcgal;  -- for CG_GenerateRoof and the other 3D functions
```

`ST_MinimumSpanningTree` and `ST_CoverageEdges` need GEOS 3.15+, and the roof functions need SFCGAL 2.3+, so run `SELECT postgis_full_version();` to check the library versions on any Postgres 19 instance. From there, test `REPACK (CONCURRENTLY)`, `COPY TO ... (FORMAT json)`, or the new PostGIS 3.7.0 SQL functions against your own spatial tables.
