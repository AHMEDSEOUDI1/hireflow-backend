// Avengers: Doomsday release in Egypt (midnight Cairo time)
const RELEASE_DATE = new Date('2026-12-16T00:00:00+02:00');

// Seconds left until the release, worked out with the server's clock
const getCountdown = (req, res) => {
    const secondsLeft = Math.max(Math.floor((RELEASE_DATE - Date.now()) / 1000), 0);

    return res.status(200).json({
        status: "success",
        data: {
            movie: "Avengers: Doomsday",
            releaseDate: RELEASE_DATE,
            secondsLeft: secondsLeft
        }
    });
};

module.exports = {
    getCountdown
};
