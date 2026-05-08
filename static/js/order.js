// Elements
const dropdown = document.getElementById("services-menu");
const genreMenu = document.getElementById("genre-menu");
const statsMenu = document.getElementById("display-stats");
const moviesMenu = document.getElementById("display-movies");

const orderDisplay = document.getElementById("order-details");
const subTotal = document.getElementById("sub-total");
const fees = document.getElementById("fees");
const total = document.getElementById("total");
const errDisplay = document.getElementById("error-details");
const submit = document.getElementById("submit");


//global states     
var currProvider;
var currGenre;
var streamingServices = services;
var totals = {};

const order = {};
const TAX_RATE = 0.13;

// listeners
dropdown.addEventListener("change", (selected)=>{
    fetch(`services/${selected.target.value}`, {
    headers: {
        'Accept': 'application/json'
    }
    }).then((res)=>{
        if(!res.ok){
            throw new Error(res.status);
    }
    console.log(res);
    return res.json();
    }).then((data)=>{
        console.log(data)
        currProvider = data;
    }).then(()=>{
        renderDeets();
    }).catch((err)=>{
        console.log("Error:", err);
    });
});

genreMenu.addEventListener("change", (selected)=>{
    currGenre = selected.target.value;
    moviesMenu.innerHTML = "<tr><th>Name(year)</th><th>Description</th><th>Price</th></tr>";
    if(currGenre == 'all'){
        renderAll();
    }
    else{
        renderGenre();
    }
});


function renderDeets() {
    statsMenu.textContent =
        `${currProvider.name} | Min Order: ${currProvider.minOrder} | Service Fee: ${currProvider.serviceFee}`;

    genreMenu.innerHTML = "";

    // ALL tab
    addGenreTab("all", "ALL", true);

    // Genre tabs
    Object.keys(currProvider.genres).forEach((genre) => {
        addGenreTab(genre, genre);
    });

    currGenre = "all";
    renderAll();
}

function addGenreTab(value, text, checked = false) {
    const label = document.createElement("label");
    label.classList.add("genre-tab");

    const input = document.createElement("input");
    input.type = "radio";
    input.name = "genre"; 
    input.value = value;
    input.checked = checked;

    const span = document.createElement("span");
    span.textContent = text;

    label.appendChild(input);
    label.appendChild(span);
    genreMenu.appendChild(label);
}

//movie renderers
function renderGenre() {
    renderMovies(currProvider.genres[currGenre]);
}

function renderAll() {
    const allMovies = [];
    Object.values(currProvider.genres).forEach(genreArray => {
        allMovies.push(...genreArray);
    });
    renderMovies(allMovies);
}

function renderMovies(movies) {
    moviesMenu.innerHTML =
        "<tr><th></th><th>Name(year)</th><th>Description</th><th>Price</th></tr>";

    const providerName = currProvider.name;

    // ALWAYS ensure provider array exists
    if (!order[providerName]) {
        order[providerName] = [];
    }

    movies.forEach((movie) => {
        const row = document.createElement("tr");

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.classList.add("movie-check");

        checkbox.checked = order[providerName].some(
            m => m.title === movie.title
        );

        checkbox.addEventListener("change", () => {
            if (!order[providerName]) {
                order[providerName] = [];
            }

            if (checkbox.checked) {
                if (!order[providerName].some(m => m.title === movie.title)) {
                    order[providerName].push(movie);
                }
            } else {
                order[providerName] = order[providerName].filter(
                    m => m.title !== movie.title
                );
            }

            updateOrderDetails();
        });

        const checkCell = document.createElement("td");
        checkCell.appendChild(checkbox);

        const title = document.createElement("td");
        const desc = document.createElement("td");
        const price = document.createElement("td");

        title.textContent = `${movie.title} (${movie.year})`;
        desc.textContent = movie.description;
        price.textContent = `$${movie.price.toFixed(2)}`;

        row.append(checkCell, title, desc, price);
        moviesMenu.appendChild(row);
    });
}

function updateOrderDetails() {
    clearOrderUI();
    totals = {
        items: 0,
        fees: {},
        subtotal: 0,
        tax: 0,
        hasError: false
    };

    Object.entries(order).forEach(([providerName, movies]) => {
        processService(providerName, movies, totals);
    });

    renderFeesAndTotal(totals);

    if (!totals.hasError && totals.items === 0) {
        errDisplay.textContent = "No movies selected.";
    }

    if (!totals.hasError && totals.items > 0) {
        const submitBtn = document.createElement("button");
        submitBtn.textContent = "Submit Order";
        submitBtn.classList.add("submit-button");
        submitBtn.addEventListener("click", handleOrderSubmit);
        submit.appendChild(submitBtn);
    }
}

function clearOrderUI() {
    orderDisplay.innerHTML = "";
    subTotal.innerHTML = "";
    fees.innerHTML = "";
    total.innerHTML = "";
    submit.innerHTML = "";
    errDisplay.innerHTML = "";
}

function processService(providerName, movies, totals) {
    if (movies.length === 0) return;
    const provider = streamingServices.find(s => s.name === providerName);

    let serviceSubtotal = 0;

    renderServiceHeader(providerName);

    movies.forEach(movie => {
        serviceSubtotal += movie.price;
        totals.items += movie.price;
        renderMovieToOrder(providerName, movie);
    });

    totals.serviceSubtotals = totals.serviceSubtotals ?? {};
    totals.serviceSubtotals[providerName] = serviceSubtotal;  // ← add this

    validateMinOrder(providerName, provider, serviceSubtotal, totals);
    applyServiceFee(provider, totals);
    renderServiceSubtotal(providerName, serviceSubtotal);
}

function renderServiceHeader(providerName) {
    const h4 = document.createElement("h4");
    h4.textContent = providerName;
    orderDisplay.appendChild(h4);
}

function renderMovieToOrder(providerName, movie) {
    const wrapper = document.createElement("div");
    const p = document.createElement("p");
    const b = document.createElement("button");

    wrapper.classList.add("item");
    b.classList.add("remove-button");

    b.movie = movie;
    b.providerName = providerName;

    b.addEventListener("click", async () => {
        const confirmed = await confirmPopup(
            `Remove "${movie.title}" from your order?`
        );
        if (!confirmed) return;

        removeMovieFromOrder(b.movie, b.providerName);
    });

    p.textContent = `${movie.title}(${movie.year}) ($${movie.price.toFixed(2)})`;
    wrapper.append(b, p);
    orderDisplay.appendChild(wrapper);
}

function renderServiceSubtotal(providerName, amount) {
    const p = document.createElement("p");
    p.textContent = `${providerName} Subtotal: $${amount.toFixed(2)}`;
    subTotal.appendChild(p);
}


function validateMinOrder(providerName, provider, serviceSubtotal, totals) {
    if (serviceSubtotal > 0 && serviceSubtotal < provider.minOrder) {
        const remaining = provider.minOrder - serviceSubtotal;
        const p = document.createElement("p");
        p.textContent =
            `${providerName}: Add $${remaining.toFixed(2)} more to meet minimum order of $${provider.minOrder.toFixed(2)}`;
        errDisplay.appendChild(p);
        totals.hasError = true;
    }
}

function applyServiceFee(provider, totals) {
    totals.fees[provider.name]= provider.serviceFee;
}

function renderFeesAndTotal(totals) {
    let serviceFees = 0;
    let breakdown = "";

    Object.entries(totals.fees).forEach(([name, fee]) => {
        serviceFees += fee;
        breakdown += `${name}: $${fee.toFixed(2)} `;
    });

    totals.subtotal = totals.items + serviceFees;
    totals.tax = totals.subtotal * TAX_RATE;
    totals.total = totals.subtotal + totals.tax;

    const itemsText = document.createElement("strong");
    itemsText.textContent = `Items: $${totals.items.toFixed(2)}`;
    subTotal.appendChild(itemsText);

    const feeText = document.createElement("strong");
    feeText.textContent =
        `Service Fees: $${serviceFees.toFixed(2)} (${breakdown})`;
    fees.appendChild(feeText);

    fees.appendChild(document.createElement("br"));

    const subtotalText = document.createElement("strong");
    subtotalText.textContent =
        `Subtotal: $${totals.subtotal.toFixed(2)}`;
    fees.appendChild(subtotalText);

    fees.appendChild(document.createElement("br"));

    const taxText = document.createElement("strong");
    taxText.textContent =
        `Tax (13%): $${totals.tax.toFixed(2)}`;
    fees.appendChild(taxText);

    const totalText = document.createElement("strong");
    totalText.textContent =
        `Total: $${(totals.subtotal + totals.tax).toFixed(2)}`;
    total.appendChild(totalText);
}

function removeMovieFromOrder(movie, providerName) {
    order[providerName] = order[providerName].filter(
        m => m !== movie
    );
    if (currGenre === 'all') {
        renderAll();
    } else {
        renderGenre();
    }
    updateOrderDetails();
}

async function handleOrderSubmit() {
    if (!(await confirmPopup("Submit order?"))){
        return;
    }
    
    if (!(await POSTOrder())){
        return;
    }
    // Clear the order object
    Object.keys(order).forEach(key => delete order[key]);
    
    // Reset dropdown to initial state
    dropdown.selectedIndex = 0;
    
    // Clear all displays
    currProvider = null;
    currGenre = null;
    statsMenu.textContent = "";
    genreMenu.innerHTML = "";
    moviesMenu.innerHTML = "";
    
    clearOrderUI();
}

async function POSTOrder() {
    console.log(JSON.stringify({totals, order}));
    try {
        const res = await fetch('submit-order', 
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({totals, order})
            }
        );
        
        
        if (!res.ok) throw new Error(res.status);
        await alertPopup('order confirmed');
        return true;
    } catch (err) {
        console.log(err);
        await alertPopup('order failed to send');
        return false;
    }
}