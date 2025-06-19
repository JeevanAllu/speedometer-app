const axios = require('axios');

setInterval(() => {
    const speed = Math.random() * 120; // Random speed between 0 and 120
    axios.post('http://localhost:5000/speed', { speed })
        .then(() => console.log(`Speed sent: ${speed.toFixed(2)} km/h`))
        .catch(err => console.error(err));
}, 1000); // Every 1 second
