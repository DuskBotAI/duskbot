import { createApi, fetchTransport, type Transport } from "./api";
import { configureLive, guestIdentity } from "./live";

const mock = import.meta.env.DEV && import.meta.env.VITE_ARTIFACTS_MOCK === "1";

const mockTransport: Transport = async (...args) => (await import("./mock")).mockTransport(...args);

export const api = createApi(mock ? mockTransport : fetchTransport);

configureLive({ getToken: async (id) => (await api.liveToken(id, guestIdentity())).token });
