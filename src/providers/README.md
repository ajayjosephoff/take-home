DatabaseProvider initializes SQLite before mounting SyncProvider on native.
SyncProvider owns the single worker, NetInfo and AppState subscriptions, and
refresh notifications. Screens consume the visit session through hooks.
The web preview has no native session.
