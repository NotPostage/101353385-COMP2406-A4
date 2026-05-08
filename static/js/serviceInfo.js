// Elements
const nameInput = document.getElementById("service-name");
const minOrderInput = document.getElementById("min-order");
const serviceFeeInput = document.getElementById("service-fee");
const saveBtn = document.getElementById("add-btn");

const genreMenu = document.getElementById("genre-menu");
const moviesMenu = document.getElementById("display-movies");

const addMovieBtn = document.getElementById("add-movie-btn");
const addGenreBtn = document.getElementById("add-genre-btn");

// Extract service ID from the URL path e.g. /services/3
const sID = window.location.pathname.split("/").pop();

// Listeners
saveBtn.addEventListener("click", async () => {
    if (!(await confirmPopup("Save changes?"))) return;

    const body = {
        name: nameInput.value,
        fee: Number(serviceFeeInput.value),
        minOrder: Number(minOrderInput.value)
    };

    try {
        const res = await fetch(`/services/${sID}/info`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
        if (!res.ok) throw new Error(res.status);
        await alertPopup("Changes saved.");
    } catch (err) {
        console.error(err);
        await alertPopup("Failed to save changes.");
    }
});

genreMenu.addEventListener("change", (e) => {
    const selected = e.target.value;
    if (selected === "All") renderAll();
    else renderGenre(selected);
});

addGenreBtn.addEventListener("click", async () => {
    const genre = document.getElementById("genre-input").value.trim();

    if (!genre) {
        await alertPopup("Genre name must not be blank.");
        return;
    }

    try {
        const res = await fetch(`/services/${sID}/genres`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ genre })
        });
        if (!res.ok) throw new Error(res.status);
        await alertPopup(`"${genre}" added.`);
        location.reload();
    } catch (err) {
        console.error(err);
        await alertPopup("Failed to add genre.");
    }
});

addMovieBtn.addEventListener("click", async () => {
    const title = document.getElementById("movie-title").value.trim();
    const year = Number(document.getElementById("movie-year").value);
    const description = document.getElementById("movie-desc").value.trim();
    const price = Number(document.getElementById("movie-price").value);
    const genre = document.getElementById("movie-genre").value;

    if (!title || !year || !description || !price || !genre) {
        await alertPopup("Please fill in all fields.");
        return;
    }

    const movie = { title, year, description, price, orderCount: 0 };
    
    const allMovies = Object.values(service.genres).flat();
    if (allMovies.some(m => m.title.toLowerCase() === movie.title.toLowerCase())) {
        await alertPopup("A movie with that title already exists in this service.");
        return;
    }

    try {
        const res = await fetch(`/services/${sID}/movies`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ genre, movie })
        });
        if (!res.ok) throw new Error(res.status);
        service.genres[genre].push(movie);
        await alertPopup(`"${title}" added.`);
        genreMenu.value === genre ? renderGenre(genre) : renderAll();
    } catch (err) {
        console.error(err);
        await alertPopup("Failed to add movie.");
    }
});

// Helpers
function removeMovieFromService(mID) {
    const genre = Object.keys(service.genres).find(g =>
        service.genres[g].some(m => m.id === mID)
    );
    if (!genre) return;
    service.genres[genre] = service.genres[genre].filter(m => m.id !== mID);
}

// Rendering
function renderAll() {
    const allMovies = [];
    Object.values(service.genres).forEach(genreArray => {
        allMovies.push(...genreArray);
    });
    renderMovies(allMovies);
}

function renderGenre(genre) {
    renderMovies(service.genres[genre]);
}

function renderMovies(movies) {
    moviesMenu.innerHTML =
        "<tr><th></th><th>Name (year)</th><th>Description</th><th>Price</th></tr>";

    movies.forEach((movie) => {
        const row = document.createElement("tr");

        const rmvBtn = document.createElement("button");
        rmvBtn.classList.add("remove-button");
        rmvBtn.value = movie.id;
        rmvBtn.addEventListener("click", async () => {
            if (!(await confirmPopup(`Remove "${movie.title}"?`))) return;
            try {
                const res = await fetch(`/services/${sID}/movies/${movie.id}`, {
                    method: "DELETE"
                });
                if (!res.ok) throw new Error(res.status);
                removeMovieFromService(movie.id);
                await alertPopup(`"${movie.title}" removed.`);
                genreMenu.value === "All" ? renderAll() : renderGenre(genreMenu.value);
            } catch (err) {
                console.error(err);
                await alertPopup("Failed to remove movie.");
            }
        });

        const removeCell = document.createElement("td");
        removeCell.appendChild(rmvBtn);

        const title = document.createElement("td");
        const desc = document.createElement("td");
        const price = document.createElement("td");

        title.textContent = `${movie.title} (${movie.year})`;
        desc.textContent = movie.description;
        price.textContent = `$${movie.price.toFixed(2)}`;

        row.append(removeCell, title, desc, price);
        moviesMenu.appendChild(row);
    });
}

// Initial render
renderAll();