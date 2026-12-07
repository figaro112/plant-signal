// PREPARED, NOT BUILT: push notifications (FCM). Called for every new alert and for share request
// answers. To add: a push_token table, an endpoint where the app saves its token, and the
// firebase-admin call here. Errors must be caught here, so that push never breaks an alert.
export async function sendPush(_userIds, _message) {}
