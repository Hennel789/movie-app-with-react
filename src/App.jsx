import React, { use } from "react";
import Search from "./components/Search.jsx";
import Spinner from "./components/Spinner.jsx"
import { useEffect, useState } from "react";
import MovieCard from "./components/MovieCard.jsx";
import { getTrendingMovies, updateSearchCount } from "./appwrite.js";

const API_BASE_URL = "https://api.themoviedb.org/3";

const API_KEY = import.meta.env.VITE_TMDB_API_KEY;

const API_OPTIONS = {
    method: "GET",
    headers: {
        accept : 'application/json',
        Authorization: `Bearer ${API_KEY}`,
    }
}

const App = () => {

    const [searchTerm, setSearchTerm] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [movieList, setMovielist] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const [trendingMovies, setTrendingMovies] = useState([]);

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 500);

        return () => clearTimeout(handler);
    }, [searchTerm]);

    const fetchMovies = async ( query = '') => {
        setIsLoading(true);
        setErrorMessage('');

        try{
            const endpoint = query
                ?`${API_BASE_URL}/search/movie?query=${encodeURIComponent(query)}`
                :`${API_BASE_URL}/discover/movie?sort_by=popularity.desc`;
            const response = await fetch(endpoint, API_OPTIONS);

            if (!response.ok) {
                throw new Error("Something went wrong");
            }

            const data = await response.json();

            if (data.Response === 'False'){
                setErrorMessage(data.Error || 'Failed to fetch movies.');
                setMovielist([]);
                return;
            }
            setMovielist(data.results || []);
            
            if(query && data.results.length > 0){
                await updateSearchCount(query, data.results[0]);
            }

        }
        catch(error){
            console.log(`Error fetching movies : ${error}`);
            setErrorMessage("Error fetching movies. Please try again later");
        }
        finally{
            setIsLoading(false);
        }
    }

    const loadTrendingMovies = async () => {
        try {
            let movies = (await getTrendingMovies()) || [];

            // If Appwrite has fewer than 5 trending entries, fetch popular movies
            // from TMDB as a fallback to ensure we display 5 items.
            if (movies.length < 5) {
                try {
                    const response = await fetch(`${API_BASE_URL}/discover/movie?sort_by=popularity.desc&page=1`, API_OPTIONS);
                    if (response.ok) {
                        const data = await response.json();
                        const tmdb = (data.results || []).map((m) => ({
                            $id: `tmdb-${m.id}`,
                            title: m.title,
                            poster_url: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : null,
                            movie_id: m.id,
                        }));

                        // Merge, preferring Appwrite entries, and avoid duplicates by movie_id
                        const existingIds = new Set(movies.map((d) => d.movie_id || d.$id));
                        for (const item of tmdb) {
                            if (movies.length >= 5) break;
                            if (!existingIds.has(item.movie_id) && !existingIds.has(item.$id)) {
                                movies.push(item);
                                existingIds.add(item.movie_id || item.$id);
                            }
                        }
                    }
                } catch (e) {
                    console.error('Error fetching fallback popular movies:', e);
                }
            }

            setTrendingMovies(movies.slice(0, 5));
        } catch (error) {
            console.error('Error loading trending movies:', error);
        }
    }

    useEffect(() => {
        fetchMovies(debouncedSearchTerm);
    }, [debouncedSearchTerm])

    useEffect(() => {
        loadTrendingMovies();
    }, []);

    return (
        <div className="pattern">
        <div className="wrapper">

            <header className="mt-0">
                <img src="./hero.png" alt="Hero Banner" />
            <h1>Find <span className="text-gradient">Movies</span> You'll Enjoy Without the Hassle</h1>

                <Search searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
            </header>

            { trendingMovies.length > 0 && (
                <section className="trending">
                    <h2>Trending Movies</h2>
                    <ul>
                        {trendingMovies.map((movie, index) => (
                            <li key={movie.$id}>
                                <p>{index + 1}</p>
                                <img src={movie.poster_url} alt={movie.title} />
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <section className="all-movies">

                <h2>All Movies</h2>
                
                {isLoading ? (
                        <Spinner />
                    ) : errorMessage ? (
                        <p className="text-red-500">{errorMessage}</p>
                    ) : (
                        <ul>
                            {movieList.map((movie) => (
                                <MovieCard key={movie.id} movie={movie} />
                            ))}
                        </ul>
                    )
                }
            </section>

        </div>
      </div>
  )
}

export default App;