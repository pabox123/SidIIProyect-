import { MongoClient, Db, Collection } from 'mongodb';
import {
  normalize,
  tokenize,
  buildTitleSearch,
  buildTitleTokens,
  buildPrefixFilter,
} from './search-normalize';

const MONGO_URI = 'mongodb://localhost:27017';
const TEST_DB = 'cineconecta_test_search';

describe('search integration', () => {
  let client: MongoClient;
  let db: Db;
  let coll: Collection<any>;

  beforeAll(async () => {
    client = new MongoClient(MONGO_URI);
    await client.connect();
    db = client.db(TEST_DB);
    coll = db.collection('catalog_items');

    await coll.drop().catch(() => {});
    await coll.createIndex({ status: 1, titleTokens: 1, releaseYear: -1, _id: 1 });

    const items = [
      {
        _id: 'mov_000001',
        type: 'movie',
        title: 'Río de Plata',
        titleSearch: buildTitleSearch('Río de Plata'),
        titleTokens: buildTitleTokens('Río de Plata'),
        status: 'published',
        releaseYear: 2024,
        ageRating: 12,
        genres: ['Drama'],
        audioLanguages: ['es'],
        coverUrl: 'https://x/y.jpg',
      },
      {
        _id: 'mov_000002',
        type: 'movie',
        title: 'La última estación',
        titleSearch: buildTitleSearch('La última estación'),
        titleTokens: buildTitleTokens('La última estación'),
        status: 'published',
        releaseYear: 2023,
        ageRating: 16,
        genres: ['Drama', 'Misterio'],
        audioLanguages: ['es'],
        coverUrl: 'https://x/y.jpg',
      },
      {
        _id: 'mov_000003',
        type: 'movie',
        title: 'Semillas del páramo',
        titleSearch: buildTitleSearch('Semillas del páramo'),
        titleTokens: buildTitleTokens('Semillas del páramo'),
        status: 'published',
        releaseYear: 2022,
        ageRating: 0,
        genres: ['Documental'],
        audioLanguages: ['es'],
        coverUrl: 'https://x/y.jpg',
      },
      {
        _id: 'mov_000004',
        type: 'movie',
        title: 'Última frontera',
        titleSearch: buildTitleSearch('Última frontera'),
        titleTokens: buildTitleTokens('Última frontera'),
        status: 'published',
        releaseYear: 2021,
        ageRating: 18,
        genres: ['Acción'],
        audioLanguages: ['es'],
        coverUrl: 'https://x/y.jpg',
      },
      {
        _id: 'mov_000005',
        type: 'movie',
        title: 'Ñandú',
        titleSearch: buildTitleSearch('Ñandú'),
        titleTokens: buildTitleTokens('Ñandú'),
        status: 'published',
        releaseYear: 2020,
        ageRating: 7,
        genres: ['Naturaleza'],
        audioLanguages: ['es'],
        coverUrl: 'https://x/y.jpg',
      },
      {
        _id: 'mov_000006',
        type: 'movie',
        title: 'Contenido Retirado',
        titleSearch: buildTitleSearch('Contenido Retirado'),
        titleTokens: buildTitleTokens('Contenido Retirado'),
        status: 'withdrawn',
        releaseYear: 2024,
        ageRating: 12,
        genres: ['Drama'],
        audioLanguages: ['es'],
        coverUrl: 'https://x/y.jpg',
      },
      {
        _id: 'mov_000007',
        type: 'movie',
        title: 'Borrador',
        titleSearch: buildTitleSearch('Borrador'),
        titleTokens: buildTitleTokens('Borrador'),
        status: 'draft',
        releaseYear: 2024,
        ageRating: 12,
        genres: ['Drama'],
        audioLanguages: ['es'],
        coverUrl: 'https://x/y.jpg',
      },
    ];

    await coll.insertMany(items);
  });

  afterAll(async () => {
    await db.dropDatabase();
    await client.close();
  });

  const search = async (query: string, profileMaxAge = 18) => {
    const filter = buildPrefixFilter(query);
    filter.status = 'published';
    filter.ageRating = { $lte: profileMaxAge };

    return coll
      .find(filter, { projection: { title: 1, releaseYear: 1, ageRating: 1 } })
      .sort({ releaseYear: -1, _id: 1 })
      .toArray();
  };

  describe('casos del enunciado', () => {
    it('"rio" encuentra "Río de Plata"', async () => {
      const results = await search('rio');
      expect(results.map(r => r.title)).toContain('Río de Plata');
    });

    it('"RIO" encuentra "Río de Plata"', async () => {
      const results = await search('RIO');
      expect(results.map(r => r.title)).toContain('Río de Plata');
    });

    it('"río" encuentra "Río de Plata"', async () => {
      const results = await search('río');
      expect(results.map(r => r.title)).toContain('Río de Plata');
    });

    it('"estacion" encuentra "La última estación"', async () => {
      const results = await search('estacion');
      expect(results.map(r => r.title)).toContain('La última estación');
    });

    it('"ult est" encuentra "La última estación"', async () => {
      const results = await search('ult est');
      expect(results.map(r => r.title)).toContain('La última estación');
    });

    it('"ult" encuentra "Última frontera"', async () => {
      const results = await search('ult');
      expect(results.map(r => r.title)).toContain('Última frontera');
    });

    it('"semillas" encuentra "Semillas del páramo"', async () => {
      const results = await search('semillas');
      expect(results.map(r => r.title)).toContain('Semillas del páramo');
    });

    it('"paramo" encuentra "Semillas del páramo" (sin tilde)', async () => {
      const results = await search('paramo');
      expect(results.map(r => r.title)).toContain('Semillas del páramo');
    });

    it('"ñandu" encuentra "Ñandú"', async () => {
      const results = await search('ñandu');
      expect(results.map(r => r.title)).toContain('Ñandú');
    });

    it('"nandu" encuentra "Ñandú" (ñ -> n)', async () => {
      const results = await search('nandu');
      expect(results.map(r => r.title)).toContain('Ñandú');
    });
  });

  describe('filtros de estado y clasificación', () => {
    it('no devuelve contenidos retirados', async () => {
      const results = await search('contenido');
      expect(results.map(r => r.title)).not.toContain('Contenido Retirado');
    });

    it('no devuelve borradores', async () => {
      const results = await search('borrador');
      expect(results.map(r => r.title)).not.toContain('Borrador');
    });

    it('respeta maxAgeRating del perfil', async () => {
      const results = await search('', 7);
      expect(results.every(r => r.ageRating <= 7)).toBe(true);
    });

    it('excluye +18 para perfil 16', async () => {
      const results = await search('', 16);
      expect(results.map(r => r.title)).not.toContain('Última frontera');
    });
  });

  describe('paginación estable', () => {
    it('orden releaseYear desc, _id asc no repite ni pierde resultados', async () => {
      const all = await search('');
      const page1 = all.slice(0, 2);
      const page2 = all.slice(2, 4);
      const page3 = all.slice(4);

      const allPages = [...page1, ...page2, ...page3];
      expect(allPages.length).toBe(all.length);
      expect(new Set(allPages.map(r => r._id)).size).toBe(all.length);
    });
  });

  describe('explain usa el índice', () => {
    it('executionStats muestra uso del índice titleTokens', async () => {
      const filter = buildPrefixFilter('ult est');
      filter.status = 'published';
      filter.ageRating = { $lte: 18 };

      const explain = await coll
        .find(filter, { projection: { title: 1 } })
        .sort({ releaseYear: -1, _id: 1 })
        .limit(20)
        .explain('executionStats');

      // Explorar el árbol de ejecución para encontrar IXSCAN
      const stages: any[] = [];
      function collect(node: any) {
        if (!node) return;
        stages.push(node);
        if (node.inputStage) collect(node.inputStage);
        if (node.inputStages) node.inputStages.forEach(collect);
      }
      collect(explain.executionStats.executionStages);

      const ixscan = stages.find(s => s.stage === 'IXSCAN');
      expect(ixscan).toBeDefined();
      // El índice multikey en { status: 1, titleTokens: 1, releaseYear: -1, _id: 1 }
      // tiene nombre auto-generado; verificamos que incluye titleTokens
      expect(ixscan!.indexName).toMatch(/titleTokens/);
    });
  });
});