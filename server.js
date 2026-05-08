const express = require('express');
const session = require('express-session');
const {MongoStore} = require('connect-mongo');
const morgan = require('morgan');
const { ObjectId } = require('mongodb');
const { connectToDatabase, disconnectFromDatabase } = require('./mwpDB');

const app = express();

app.set('view engine', 'pug');
app.set('views', 'views');

app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('static'));

app.use(session({
    secret: 'comp2406secret',
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
        mongoUrl: 'mongodb://127.0.0.1:27017/mwp',
        collectionName: 'sessions'
    })
}));

// ---------------- DB HELPER ----------------
async function getCollection(name) {
    const db = await connectToDatabase();
    return db.collection(name);
}

// ---------------- AUTH ----------------
function guestOnly(req, res, next) {
    if (req.session.user) return res.redirect('/');
    next();
}

function isLoggedIn(req, res, next) {
    if (!req.session.user) return res.redirect('/login');
    next();
}

function isAdmin(req, res, next) {
    if (!req.session.user || !req.session.user.admin) {
        return res.sendStatus(403);
    }
    next();
}

// ---------------- HOME ----------------
app.get('/', (req, res) => {
    res.render('home', { user: req.session.user, page: 0 });
});

// ---------------- LOGIN ----------------
app.get('/login', guestOnly, (req, res) => {
    res.render('login', { error: null, page: -1 });
});

app.post('/login', guestOnly, async (req, res) => {
    const { username, password } = req.body;
    const users = await getCollection('users');

    const user = await users.findOne({ username });

    if (!user || user.password !== password) {
        return res.render('login', { error: 'Invalid credentials', page: -1 });
    }

    req.session.user = user;
    res.redirect('/');
});

// ---------------- LOGOUT ----------------
app.get('/logout', isLoggedIn, (req, res) => {
    req.session.destroy(() => res.redirect('/'));
});

// ---------------- REGISTER ----------------
app.get('/register', guestOnly, (req, res) => {
    res.render('register', { error: null, page: -1 });
});

app.post('/register', guestOnly, async (req, res) => {
    const { username, password, privacy } = req.body;
    const users = await getCollection('users');

    const exists = await users.findOne({ username });
    if (exists) {
        return res.render('register', { error: 'Username exists', page: -1 });
    }

    const newUser = {
        username,
        password,
        privacy: privacy === 'on',
        admin: false
    };

    const result = await users.insertOne(newUser);
    newUser._id = result.insertedId;

    req.session.user = newUser;
    res.redirect('/');
});

// ---------------- ORDER ----------------
app.get('/order', isLoggedIn, async (req, res) => {
    const services = await (await getCollection('services')).find().toArray();
    res.render('orderForm', { services, user: req.session.user, page: 1 });
});

app.post('/submit-order', isLoggedIn, async (req, res) => {
    try {
        const orders = await getCollection('orders');
        const totals = req.body.totals || {};
        totals.total = totals.total ?? (totals.subtotal || 0) + (totals.tax || 0);

        const moviesByProvider = req.body.order || {}; // { "Stream It": [{id, title, price,...}] }

        await orders.insertOne({
            user: req.session.user._id,
            totals,
            movies: moviesByProvider,
            createdAt: new Date()
        });

        // update service stats 
        const servicesCol = await getCollection('services');

        for (const [providerName, movies] of Object.entries(moviesByProvider)) {
            if (!movies || movies.length === 0) continue;

            const service = await servicesCol.findOne({ name: providerName });
            if (!service) continue;

            const orderRevenue = movies.reduce((sum, m) => sum + Number(m.price || 0), 0);

            // Increment per-movie order counter inside genres
            const orderedIds = new Set(movies.map(m => m.id));
            for (const genre of Object.values(service.genres)) {
                for (const movie of genre) {
                    if (orderedIds.has(movie.id)) {
                        movie.orders = (movie.orders || 0) + 1;
                    }
                }
            }

            // Recalculate most popular movie
            let popularTitle = null;
            let maxOrders = 0;
            for (const genre of Object.values(service.genres)) {
                for (const movie of genre) {
                    if ((movie.orders || 0) > maxOrders) {
                        maxOrders = movie.orders;
                        popularTitle = movie.title;
                    }
                }
            }

            await servicesCol.updateOne(
                { name: providerName },
                {
                    $inc: { orders: 1, revenue: orderRevenue },
                    $set:  { popular: popularTitle, genres: service.genres }
                }
            );
        }

        res.sendStatus(200);
    } catch (err) {
        console.error(err);
        res.sendStatus(500);
    }
});
// ---------------- STATS ----------------
app.get('/stats', isLoggedIn, async (req, res) => {
    const services = await (await getCollection('services')).find().toArray();
    res.render('stats', { services, user: req.session.user, page: 2 });
});

// ---------------- USERS (ADMIN) ----------------
app.get('/users', isAdmin, async (req, res) => {
    const users = await (await getCollection('users')).find().toArray();

    if (req.accepts('html')) {
        return res.render('users', { users, user: req.session.user, page: 4 });
    }
    return res.json(users.map(u => ({
                id: u._id,
                username: u.username,
                privacy: u.privacy
            })));
    
});

app.delete('/users/:id', isAdmin, async (req, res) => {
    const users = await getCollection('users');

    const result = await users.deleteOne({ _id: new ObjectId(req.params.id) });
    if (!result.deletedCount) return res.sendStatus(404);

    res.sendStatus(204);
});

// ---------------- PROFILE ----------------
app.get('/users/:id', isLoggedIn, async (req, res) => {
    const users = await getCollection('users');
    const orders = await getCollection('orders');

    const profile = await users.findOne({ _id: new ObjectId(req.params.id) });
    if (!profile) return res.sendStatus(404);

    if (profile.privacy && !req.session.user.admin &&
        profile._id.toString() !== req.session.user._id.toString()) {
        return res.sendStatus(403);
    }

    const userOrders = await orders.find({ user: profile._id.toString() }).toArray();

    res.render('userProfile', {
        profile,
        orders: userOrders,
        user: req.session.user,
        page: 5
    });
});

app.put('/users/:id', isLoggedIn, async (req, res) => {
    const userId = new ObjectId(req.params.id);
    if (!req.session.user.admin && req.session.user._id.toString() !== userId.toString()) {
        return res.sendStatus(403);
    }

    const users = await getCollection('users');
    const privacy = req.body.privacy === 'on' || req.body.privacy === true;
    const update = {
        username: req.body.username,
        password: req.body.password,
        privacy
    };

    const result = await users.updateOne({ _id: userId }, { $set: update });
    if (!result.matchedCount) return res.sendStatus(404);

    if (req.session.user._id.toString() === userId.toString()) {
        req.session.user = {
            ...req.session.user,
            ...update
        };
    }

    res.json({ message: 'Profile updated.' });
});

// ---------------- SERVICES (ADMIN) ----------------
app.route('/services')

    .get(isAdmin, async (req, res) => {
        const services = await (await getCollection('services')).find().toArray();

        if (req.accepts('html')) {
            res.render('services', {
                services,
                user: req.session.user,
                page: 3
            });
        } else {
            res.json({
                count: services.length,
                services: services.map(s => ({ id: s.id, name: s.name }))
            });
        }
    })

    .post(isAdmin, async (req, res) => {
        const collection = await getCollection('services');

        const last = await collection.find().sort({ id: -1 }).limit(1).next();
        const nextId = last ? last.id + 1 : 1;
        const serviceFee = req.body.serviceFee ?? req.body.fee;

        const newService = {
            id: nextId,
            name: req.body.name,
            serviceFee: Number(serviceFee),
            minOrder: Number(req.body.minOrder),
            revenue: 0,
            orders: 0,
            genres: {},
            popular: null
        };

        await collection.insertOne(newService);
        res.redirect('/services');
    });

// ---------------- SERVICE DETAILS ----------------
app.route('/services/:sID')
    .get(isLoggedIn, async (req, res) => {
        const sID = Number(req.params.sID);
        const service = await (await getCollection('services')).findOne({ id: sID });

        if (!service) return res.sendStatus(404);
        if (req.session.user.admin && req.accepts(["html"])) { //only gives editor page to admins to prevent manual requests
            return res.render('serviceInfo', {
                service,
                user: req.session.user
            });
        }
        
        return res.json(service);
    })
    .put(isAdmin, async (req, res) => {
        const sID = Number(req.params.sID);
        const collection = await getCollection('services');

        const service = await collection.findOne({ id: sID });
        if (!service) return res.sendStatus(404);

        if (req.body.name) service.name = req.body.name;
        const serviceFee = req.body.serviceFee ?? req.body.fee;
        if (serviceFee !== undefined) service.serviceFee = Number(serviceFee);
        if (req.body.minOrder !== undefined) service.minOrder = Number(req.body.minOrder);

        await collection.replaceOne({ _id: service._id }, service);

        res.sendStatus(200);
    })
    .delete(isAdmin, async (req, res) => {
        const result = await (await getCollection('services'))
            .deleteOne({ id: Number(req.params.sID) });

        if (!result.deletedCount) return res.sendStatus(404);
        res.sendStatus(204);
    });

// ---------------- GENRES ----------------
app.put('/services/:sID/info', isAdmin, async (req, res) => {
    const sID = Number(req.params.sID);
    const collection = await getCollection('services');

    const service = await collection.findOne({ id: sID });
    if (!service) return res.sendStatus(404);

    if (req.body.name) service.name = req.body.name;
    const serviceFee = req.body.serviceFee ?? req.body.fee;
    if (serviceFee !== undefined) service.serviceFee = Number(serviceFee);
    if (req.body.minOrder !== undefined) service.minOrder = Number(req.body.minOrder);

    await collection.replaceOne({ _id: service._id }, service);
    res.sendStatus(200);
});

app.post('/services/:sID/genres', isAdmin, async (req, res) => {
    const sID = Number(req.params.sID);
    const { genre } = req.body;

    const collection = await getCollection('services');
    const service = await collection.findOne({ id: sID });

    if (!service) return res.sendStatus(404);
    if (service.genres[genre]) return res.sendStatus(400);

    service.genres[genre] = [];

    await collection.replaceOne({ _id: service._id }, service);
    res.status(201).json({ genre });
});

// ---------------- MOVIES ----------------
app.post('/services/:sID/movies', isAdmin, async (req, res) => {
    const sID = Number(req.params.sID);
    const { genre, movie } = req.body;

    const collection = await getCollection('services');
    const service = await collection.findOne({ id: sID });

    if (!service || !service.genres[genre]) return res.sendStatus(400);

    let maxId = 0;
    Object.values(service.genres).forEach(movies => {
        movies.forEach(m => {
            if (m.id > maxId) maxId = m.id;
        });
    });

    const newMovie = { id: maxId + 1, ...movie };
    service.genres[genre].push(newMovie);

    await collection.replaceOne({ _id: service._id }, service);

    res.status(201).json(newMovie);
});

app.delete('/services/:sID/movies/:mID', isAdmin, async (req, res) => {
    const sID = Number(req.params.sID);
    const mID = Number(req.params.mID);

    const collection = await getCollection('services');
    const service = await collection.findOne({ id: sID });

    if (!service) return res.sendStatus(404);

    for (const genre in service.genres) {
        service.genres[genre] = service.genres[genre].filter(m => m.id !== mID);
    }

    await collection.replaceOne({ _id: service._id }, service);

    res.sendStatus(204);
});

// ---------------- START ----------------
async function start() {
    await connectToDatabase();
    app.listen(3000, () => {
        console.log('Server running on http://localhost:3000');
    });
}

start();

process.on('SIGINT', async () => {
    await disconnectFromDatabase();
    process.exit();
});