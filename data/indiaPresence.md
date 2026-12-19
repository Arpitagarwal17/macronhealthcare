# India presence map

The server and the authenticated editor share the state shapes, label guides and
district points in `indiaPresence.json`. The saved website stores selections by
state and district code. An empty selection is intentional. The homepage and
Company Information banner use the same selection with separate display switches.

- State outlines come from [Survey of India boundaries](https://github.com/ramSeraph/indian_admin_boundaries/releases/tag/states).
- District names and geometry come from [LGD via Bharatlas, December 2026](https://bharatlas.com/view/lgd_districts), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The two records with LGD code 0 use their lowercase names as local IDs.
- The coordinates are in India NSF LCC (EPSG 7755) projected to a 680 × 456 view box at 7,778.658 m per unit. Shapes use quarter units. Each new marker is an illustrative interior point of the district, typically the centroid of its largest polygon. The 39 original marker positions are preserved.
- The source lacks shapes for six new districts in Ladakh. Approximate points near Khaltsi, Diskit, Nyoma, Padum, Drass and Sankoo are used. Leh and Kargil use their town positions to avoid overlap with the new districts.
- Points represent areas of activity. They are not office addresses. District names belong in the editor only.
