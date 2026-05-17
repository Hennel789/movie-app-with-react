import { Client, Databases, ID, Query } from 'appwrite';

const PROJECT_ID = import.meta.env.VITE_APPWRITE_PROJECT_ID;
const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID;
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_ID;

let databases = null;

const ENDPOINT = import.meta.env.VITE_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1';

if (PROJECT_ID && DATABASE_ID && COLLECTION_ID) {
    try {
        const client = new Client()
            .setEndpoint(ENDPOINT)
            .setProject(PROJECT_ID);

        databases = new Databases(client);
    } catch (e) {
        // eslint-disable-next-line no-console
        console.error('Appwrite client initialization failed', e);
        databases = null;
    }
} else {
    if (import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.info('Appwrite env vars missing; skipping DB calls.');
    }
}

export const updateSearchCount = async (searchTerm, movie) => {
    if (!searchTerm) {
        if (import.meta.env.DEV) console.info('updateSearchCount: no searchTerm provided');
        return;
    }

    if (!databases) {
        if (import.meta.env.DEV) console.info('updateSearchCount: Appwrite not initialized; skipping DB write', { searchTerm, movieId: movie?.id });
        return;
    }

    if (import.meta.env.DEV) console.info('updateSearchCount: starting', { searchTerm, movieId: movie?.id });

    try {
        const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
            Query.equal('searchTerm', searchTerm),
            Query.limit(1),
        ]);

        if (import.meta.env.DEV) console.info('updateSearchCount: listDocuments result', res);

        if (res?.documents?.length > 0) {
            const doc = res.documents[0];
            const updated = await databases.updateDocument(DATABASE_ID, COLLECTION_ID, doc.$id, {
                ...doc,
                count: (doc.count || 0) + 1,
            });
            if (import.meta.env.DEV) console.info('updateSearchCount: document updated', updated);
            return updated;
        }

        const created = await databases.createDocument(
            DATABASE_ID,
            COLLECTION_ID,
            ID.unique(),
            {
                searchTerm,
                count: 1,
                movie_id: movie?.id || null,
                poster_url: movie?.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : null,
            }
        );

        if (import.meta.env.DEV) console.info('updateSearchCount: document created', created);
        return created;
    } catch (error) {
        // eslint-disable-next-line no-console
        console.error('updateSearchCount: Error updating search count:', error);
        return null;
    }
};

export const getTrendingMovies = async () => {
    try{
        const result = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
            Query.limit(5),
            Query.orderDesc('count')
        ]);

        return result.documents;
    } catch(error){
        console.error(error);
    }
}