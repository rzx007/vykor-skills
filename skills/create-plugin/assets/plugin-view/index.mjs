/*! SPDX-License-Identifier: MIT */
// Generated from packages/plugin-view/src/index.ts. Run node scripts/sync-plugin-view-skill.mjs.
/// <reference lib="dom" />
const protocol = "bobannomi.plugin-view";
function connectPort() {
    if (window === window.parent)
        return Promise.reject(new Error("Desktop contribution requires a host frame"));
    return new Promise((resolve, reject) => {
        const receive = (event) => {
            if (event.source !== window.parent ||
                event.data?.type !== `${protocol}.connect` ||
                event.data?.version !== 1 ||
                event.ports.length !== 1)
                return;
            clearTimeout(timer);
            window.removeEventListener("message", receive);
            resolve(event.ports[0]);
        };
        const timer = setTimeout(() => {
            window.removeEventListener("message", receive);
            window.parent.postMessage({ type: `${protocol}.error`, version: 1 }, "*");
            reject(new Error("Desktop host did not connect"));
        }, 15000);
        window.addEventListener("message", receive);
        window.parent.postMessage({ type: `${protocol}.ready`, version: 1 }, "*");
    });
}
/** Call once per document. A subscription delivers its initial value and later changes. */
export async function connectDesktopHost() {
    const port = await connectPort();
    let nextId = 0;
    let closed = false;
    const pending = new Map();
    const listeners = {
        context: new Set(),
        surface: new Set(),
        session: new Set(),
    };
    function request(method, params = {}) {
        if (closed)
            return Promise.reject(new Error("Desktop host connection closed"));
        const id = String(++nextId);
        return new Promise((resolve, reject) => {
            // A user may leave the draft confirmation open. Only an actual decision or
            // the document closing ends that request.
            const timer = method === "composer.insert"
                ? undefined
                : setTimeout(() => finish(null, "Desktop host request timed out"), 30000);
            const finish = (value, error) => {
                clearTimeout(timer);
                pending.delete(id);
                if (error !== undefined)
                    reject(new Error(error));
                else
                    resolve(value);
            };
            pending.set(id, { finish });
            try {
                port.postMessage({ version: 1, id, method, params });
            }
            catch (error) {
                finish(null, String(error));
            }
        });
    }
    port.onmessage = ({ data }) => {
        if (data?.version !== 1)
            return;
        if (data.event === "disconnect")
            disconnect();
        else if (data.event === "context")
            for (const listener of listeners.context)
                listener(data.value);
        else if (data.event === "surface")
            for (const listener of listeners.surface)
                listener(data.value);
        else if (data.event === "session")
            for (const listener of listeners.session)
                listener(data.value);
        else
            pending.get(data.id)?.finish(data.result, data.error);
    };
    function topic(name, subscribers) {
        return {
            read: () => request(name + ".read"),
            subscribe: async (listener) => {
                subscribers.add(listener);
                try {
                    listener(await request(name + ".subscribe"));
                }
                catch (error) {
                    subscribers.delete(listener);
                    throw error;
                }
                return () => {
                    subscribers.delete(listener);
                    if (!subscribers.size)
                        void request(name + ".subscribe", { active: false }).catch(() => { });
                };
            },
        };
    }
    function disconnect() {
        if (closed)
            return;
        closed = true;
        port.removeEventListener("close", disconnect);
        port.close();
        listeners.context.clear();
        listeners.surface.clear();
        listeners.session.clear();
        for (const item of pending.values())
            item.finish(null, "Desktop host connection closed");
        window.removeEventListener("pagehide", disconnect);
    }
    port.addEventListener("close", disconnect, { once: true });
    window.addEventListener("pagehide", disconnect, { once: true });
    return {
        host: {
            describe: () => request("host.describe"),
        },
        context: topic("context", listeners.context),
        surface: topic("surface", listeners.surface),
        session: {
            readSummary: () => request("session.readSummary"),
            readMessages: (options = {}) => request("session.readMessages", options),
            readTool: (tool) => request("session.readTool", tool),
            subscribe: topic("session", listeners.session).subscribe,
        },
        navigation: {
            revealMessage: async (target) => {
                await request("navigation.revealMessage", target);
            },
        },
        composer: {
            insert: async (draft) => {
                await request("composer.insert", draft);
            },
        },
        settings: {
            read: () => request("settings.read"),
            write: async (update) => {
                await request("settings.write", update);
            },
        },
        view: {
            open: async (id) => {
                await request("view.open", { id });
            },
            close: async () => {
                await request("view.close");
            },
        },
        state: {
            read: () => request("state.read"),
            write: async (value) => {
                await request("state.write", { value });
            },
        },
        disconnect,
    };
}
