/** Socket.IO channel holding every connection of one user. The colon keeps it apart from room IDs. */
const userChannel = (userId) => `user:${userId}`;

module.exports = { userChannel };
