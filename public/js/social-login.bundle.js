var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// node_modules/@capacitor/core/dist/index.js
var createCapacitorPlatforms, initPlatforms, CapacitorPlatforms, addPlatform, setPlatform, ExceptionCode, CapacitorException, getPlatformId, createCapacitor, initCapacitorGlobal, Capacitor, registerPlugin, Plugins, WebPlugin, encode, decode, CapacitorCookiesPluginWeb, CapacitorCookies, readBlobAsBase64, normalizeHttpHeaders, buildUrlParams, buildRequestInit, CapacitorHttpPluginWeb, CapacitorHttp;
var init_dist = __esm({
  "node_modules/@capacitor/core/dist/index.js"() {
    createCapacitorPlatforms = (win) => {
      const defaultPlatformMap = /* @__PURE__ */ new Map();
      defaultPlatformMap.set("web", { name: "web" });
      const capPlatforms = win.CapacitorPlatforms || {
        currentPlatform: { name: "web" },
        platforms: defaultPlatformMap
      };
      const addPlatform2 = (name, platform) => {
        capPlatforms.platforms.set(name, platform);
      };
      const setPlatform2 = (name) => {
        if (capPlatforms.platforms.has(name)) {
          capPlatforms.currentPlatform = capPlatforms.platforms.get(name);
        }
      };
      capPlatforms.addPlatform = addPlatform2;
      capPlatforms.setPlatform = setPlatform2;
      return capPlatforms;
    };
    initPlatforms = (win) => win.CapacitorPlatforms = createCapacitorPlatforms(win);
    CapacitorPlatforms = /* @__PURE__ */ initPlatforms(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
    addPlatform = CapacitorPlatforms.addPlatform;
    setPlatform = CapacitorPlatforms.setPlatform;
    (function(ExceptionCode2) {
      ExceptionCode2["Unimplemented"] = "UNIMPLEMENTED";
      ExceptionCode2["Unavailable"] = "UNAVAILABLE";
    })(ExceptionCode || (ExceptionCode = {}));
    CapacitorException = class extends Error {
      constructor(message, code, data) {
        super(message);
        this.message = message;
        this.code = code;
        this.data = data;
      }
    };
    getPlatformId = (win) => {
      var _a, _b;
      if (win === null || win === void 0 ? void 0 : win.androidBridge) {
        return "android";
      } else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) {
        return "ios";
      } else {
        return "web";
      }
    };
    createCapacitor = (win) => {
      var _a, _b, _c, _d, _e;
      const capCustomPlatform = win.CapacitorCustomPlatform || null;
      const cap = win.Capacitor || {};
      const Plugins2 = cap.Plugins = cap.Plugins || {};
      const capPlatforms = win.CapacitorPlatforms;
      const defaultGetPlatform = () => {
        return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
      };
      const getPlatform = ((_a = capPlatforms === null || capPlatforms === void 0 ? void 0 : capPlatforms.currentPlatform) === null || _a === void 0 ? void 0 : _a.getPlatform) || defaultGetPlatform;
      const defaultIsNativePlatform = () => getPlatform() !== "web";
      const isNativePlatform = ((_b = capPlatforms === null || capPlatforms === void 0 ? void 0 : capPlatforms.currentPlatform) === null || _b === void 0 ? void 0 : _b.isNativePlatform) || defaultIsNativePlatform;
      const defaultIsPluginAvailable = (pluginName) => {
        const plugin = registeredPlugins.get(pluginName);
        if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) {
          return true;
        }
        if (getPluginHeader(pluginName)) {
          return true;
        }
        return false;
      };
      const isPluginAvailable = ((_c = capPlatforms === null || capPlatforms === void 0 ? void 0 : capPlatforms.currentPlatform) === null || _c === void 0 ? void 0 : _c.isPluginAvailable) || defaultIsPluginAvailable;
      const defaultGetPluginHeader = (pluginName) => {
        var _a2;
        return (_a2 = cap.PluginHeaders) === null || _a2 === void 0 ? void 0 : _a2.find((h) => h.name === pluginName);
      };
      const getPluginHeader = ((_d = capPlatforms === null || capPlatforms === void 0 ? void 0 : capPlatforms.currentPlatform) === null || _d === void 0 ? void 0 : _d.getPluginHeader) || defaultGetPluginHeader;
      const handleError = (err) => win.console.error(err);
      const pluginMethodNoop = (_target, prop, pluginName) => {
        return Promise.reject(`${pluginName} does not have an implementation of "${prop}".`);
      };
      const registeredPlugins = /* @__PURE__ */ new Map();
      const defaultRegisterPlugin = (pluginName, jsImplementations = {}) => {
        const registeredPlugin = registeredPlugins.get(pluginName);
        if (registeredPlugin) {
          console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
          return registeredPlugin.proxy;
        }
        const platform = getPlatform();
        const pluginHeader = getPluginHeader(pluginName);
        let jsImplementation;
        const loadPluginImplementation = async () => {
          if (!jsImplementation && platform in jsImplementations) {
            jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
          } else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) {
            jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
          }
          return jsImplementation;
        };
        const createPluginMethod = (impl, prop) => {
          var _a2, _b2;
          if (pluginHeader) {
            const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
            if (methodHeader) {
              if (methodHeader.rtype === "promise") {
                return (options) => cap.nativePromise(pluginName, prop.toString(), options);
              } else {
                return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
              }
            } else if (impl) {
              return (_a2 = impl[prop]) === null || _a2 === void 0 ? void 0 : _a2.bind(impl);
            }
          } else if (impl) {
            return (_b2 = impl[prop]) === null || _b2 === void 0 ? void 0 : _b2.bind(impl);
          } else {
            throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, ExceptionCode.Unimplemented);
          }
        };
        const createPluginMethodWrapper = (prop) => {
          let remove;
          const wrapper = (...args) => {
            const p = loadPluginImplementation().then((impl) => {
              const fn = createPluginMethod(impl, prop);
              if (fn) {
                const p2 = fn(...args);
                remove = p2 === null || p2 === void 0 ? void 0 : p2.remove;
                return p2;
              } else {
                throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, ExceptionCode.Unimplemented);
              }
            });
            if (prop === "addListener") {
              p.remove = async () => remove();
            }
            return p;
          };
          wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
          Object.defineProperty(wrapper, "name", {
            value: prop,
            writable: false,
            configurable: false
          });
          return wrapper;
        };
        const addListener = createPluginMethodWrapper("addListener");
        const removeListener = createPluginMethodWrapper("removeListener");
        const addListenerNative = (eventName, callback) => {
          const call = addListener({ eventName }, callback);
          const remove = async () => {
            const callbackId = await call;
            removeListener({
              eventName,
              callbackId
            }, callback);
          };
          const p = new Promise((resolve) => call.then(() => resolve({ remove })));
          p.remove = async () => {
            console.warn(`Using addListener() without 'await' is deprecated.`);
            await remove();
          };
          return p;
        };
        const proxy = new Proxy({}, {
          get(_, prop) {
            switch (prop) {
              // https://github.com/facebook/react/issues/20030
              case "$$typeof":
                return void 0;
              case "toJSON":
                return () => ({});
              case "addListener":
                return pluginHeader ? addListenerNative : addListener;
              case "removeListener":
                return removeListener;
              default:
                return createPluginMethodWrapper(prop);
            }
          }
        });
        Plugins2[pluginName] = proxy;
        registeredPlugins.set(pluginName, {
          name: pluginName,
          proxy,
          platforms: /* @__PURE__ */ new Set([
            ...Object.keys(jsImplementations),
            ...pluginHeader ? [platform] : []
          ])
        });
        return proxy;
      };
      const registerPlugin2 = ((_e = capPlatforms === null || capPlatforms === void 0 ? void 0 : capPlatforms.currentPlatform) === null || _e === void 0 ? void 0 : _e.registerPlugin) || defaultRegisterPlugin;
      if (!cap.convertFileSrc) {
        cap.convertFileSrc = (filePath) => filePath;
      }
      cap.getPlatform = getPlatform;
      cap.handleError = handleError;
      cap.isNativePlatform = isNativePlatform;
      cap.isPluginAvailable = isPluginAvailable;
      cap.pluginMethodNoop = pluginMethodNoop;
      cap.registerPlugin = registerPlugin2;
      cap.Exception = CapacitorException;
      cap.DEBUG = !!cap.DEBUG;
      cap.isLoggingEnabled = !!cap.isLoggingEnabled;
      cap.platform = cap.getPlatform();
      cap.isNative = cap.isNativePlatform();
      return cap;
    };
    initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
    Capacitor = /* @__PURE__ */ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
    registerPlugin = Capacitor.registerPlugin;
    Plugins = Capacitor.Plugins;
    WebPlugin = class {
      constructor(config) {
        this.listeners = {};
        this.retainedEventArguments = {};
        this.windowListeners = {};
        if (config) {
          console.warn(`Capacitor WebPlugin "${config.name}" config object was deprecated in v3 and will be removed in v4.`);
          this.config = config;
        }
      }
      addListener(eventName, listenerFunc) {
        let firstListener = false;
        const listeners = this.listeners[eventName];
        if (!listeners) {
          this.listeners[eventName] = [];
          firstListener = true;
        }
        this.listeners[eventName].push(listenerFunc);
        const windowListener = this.windowListeners[eventName];
        if (windowListener && !windowListener.registered) {
          this.addWindowListener(windowListener);
        }
        if (firstListener) {
          this.sendRetainedArgumentsForEvent(eventName);
        }
        const remove = async () => this.removeListener(eventName, listenerFunc);
        const p = Promise.resolve({ remove });
        return p;
      }
      async removeAllListeners() {
        this.listeners = {};
        for (const listener in this.windowListeners) {
          this.removeWindowListener(this.windowListeners[listener]);
        }
        this.windowListeners = {};
      }
      notifyListeners(eventName, data, retainUntilConsumed) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          if (retainUntilConsumed) {
            let args = this.retainedEventArguments[eventName];
            if (!args) {
              args = [];
            }
            args.push(data);
            this.retainedEventArguments[eventName] = args;
          }
          return;
        }
        listeners.forEach((listener) => listener(data));
      }
      hasListeners(eventName) {
        return !!this.listeners[eventName].length;
      }
      registerWindowListener(windowEventName, pluginEventName) {
        this.windowListeners[pluginEventName] = {
          registered: false,
          windowEventName,
          pluginEventName,
          handler: (event) => {
            this.notifyListeners(pluginEventName, event);
          }
        };
      }
      unimplemented(msg = "not implemented") {
        return new Capacitor.Exception(msg, ExceptionCode.Unimplemented);
      }
      unavailable(msg = "not available") {
        return new Capacitor.Exception(msg, ExceptionCode.Unavailable);
      }
      async removeListener(eventName, listenerFunc) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          return;
        }
        const index = listeners.indexOf(listenerFunc);
        this.listeners[eventName].splice(index, 1);
        if (!this.listeners[eventName].length) {
          this.removeWindowListener(this.windowListeners[eventName]);
        }
      }
      addWindowListener(handle) {
        window.addEventListener(handle.windowEventName, handle.handler);
        handle.registered = true;
      }
      removeWindowListener(handle) {
        if (!handle) {
          return;
        }
        window.removeEventListener(handle.windowEventName, handle.handler);
        handle.registered = false;
      }
      sendRetainedArgumentsForEvent(eventName) {
        const args = this.retainedEventArguments[eventName];
        if (!args) {
          return;
        }
        delete this.retainedEventArguments[eventName];
        args.forEach((arg) => {
          this.notifyListeners(eventName, arg);
        });
      }
    };
    encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
    decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
    CapacitorCookiesPluginWeb = class extends WebPlugin {
      async getCookies() {
        const cookies = document.cookie;
        const cookieMap = {};
        cookies.split(";").forEach((cookie) => {
          if (cookie.length <= 0)
            return;
          let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
          key = decode(key).trim();
          value = decode(value).trim();
          cookieMap[key] = value;
        });
        return cookieMap;
      }
      async setCookie(options) {
        try {
          const encodedKey = encode(options.key);
          const encodedValue = encode(options.value);
          const expires = `; expires=${(options.expires || "").replace("expires=", "")}`;
          const path = (options.path || "/").replace("path=", "");
          const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
          document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async deleteCookie(options) {
        try {
          document.cookie = `${options.key}=; Max-Age=0`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearCookies() {
        try {
          const cookies = document.cookie.split(";") || [];
          for (const cookie of cookies) {
            document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
          }
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearAllCookies() {
        try {
          await this.clearCookies();
        } catch (error) {
          return Promise.reject(error);
        }
      }
    };
    CapacitorCookies = registerPlugin("CapacitorCookies", {
      web: () => new CapacitorCookiesPluginWeb()
    });
    readBlobAsBase64 = async (blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64String = reader.result;
        resolve(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(blob);
    });
    normalizeHttpHeaders = (headers = {}) => {
      const originalKeys = Object.keys(headers);
      const loweredKeys = Object.keys(headers).map((k) => k.toLocaleLowerCase());
      const normalized = loweredKeys.reduce((acc, key, index) => {
        acc[key] = headers[originalKeys[index]];
        return acc;
      }, {});
      return normalized;
    };
    buildUrlParams = (params, shouldEncode = true) => {
      if (!params)
        return null;
      const output = Object.entries(params).reduce((accumulator, entry) => {
        const [key, value] = entry;
        let encodedValue;
        let item;
        if (Array.isArray(value)) {
          item = "";
          value.forEach((str) => {
            encodedValue = shouldEncode ? encodeURIComponent(str) : str;
            item += `${key}=${encodedValue}&`;
          });
          item.slice(0, -1);
        } else {
          encodedValue = shouldEncode ? encodeURIComponent(value) : value;
          item = `${key}=${encodedValue}`;
        }
        return `${accumulator}&${item}`;
      }, "");
      return output.substr(1);
    };
    buildRequestInit = (options, extra = {}) => {
      const output = Object.assign({ method: options.method || "GET", headers: options.headers }, extra);
      const headers = normalizeHttpHeaders(options.headers);
      const type = headers["content-type"] || "";
      if (typeof options.data === "string") {
        output.body = options.data;
      } else if (type.includes("application/x-www-form-urlencoded")) {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(options.data || {})) {
          params.set(key, value);
        }
        output.body = params.toString();
      } else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
        const form = new FormData();
        if (options.data instanceof FormData) {
          options.data.forEach((value, key) => {
            form.append(key, value);
          });
        } else {
          for (const key of Object.keys(options.data)) {
            form.append(key, options.data[key]);
          }
        }
        output.body = form;
        const headers2 = new Headers(output.headers);
        headers2.delete("content-type");
        output.headers = headers2;
      } else if (type.includes("application/json") || typeof options.data === "object") {
        output.body = JSON.stringify(options.data);
      }
      return output;
    };
    CapacitorHttpPluginWeb = class extends WebPlugin {
      /**
       * Perform an Http request given a set of options
       * @param options Options to build the HTTP request
       */
      async request(options) {
        const requestInit = buildRequestInit(options, options.webFetchExtra);
        const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
        const url = urlParams ? `${options.url}?${urlParams}` : options.url;
        const response = await fetch(url, requestInit);
        const contentType = response.headers.get("content-type") || "";
        let { responseType = "text" } = response.ok ? options : {};
        if (contentType.includes("application/json")) {
          responseType = "json";
        }
        let data;
        let blob;
        switch (responseType) {
          case "arraybuffer":
          case "blob":
            blob = await response.blob();
            data = await readBlobAsBase64(blob);
            break;
          case "json":
            data = await response.json();
            break;
          case "document":
          case "text":
          default:
            data = await response.text();
        }
        const headers = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        return {
          data,
          headers,
          status: response.status,
          url: response.url
        };
      }
      /**
       * Perform an Http GET request given a set of options
       * @param options Options to build the HTTP request
       */
      async get(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
      }
      /**
       * Perform an Http POST request given a set of options
       * @param options Options to build the HTTP request
       */
      async post(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
      }
      /**
       * Perform an Http PUT request given a set of options
       * @param options Options to build the HTTP request
       */
      async put(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
      }
      /**
       * Perform an Http PATCH request given a set of options
       * @param options Options to build the HTTP request
       */
      async patch(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
      }
      /**
       * Perform an Http DELETE request given a set of options
       * @param options Options to build the HTTP request
       */
      async delete(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
      }
    };
    CapacitorHttp = registerPlugin("CapacitorHttp", {
      web: () => new CapacitorHttpPluginWeb()
    });
  }
});

// node_modules/@capgo/capacitor-social-login/dist/esm/base.js
var BaseSocialLogin;
var init_base = __esm({
  "node_modules/@capgo/capacitor-social-login/dist/esm/base.js"() {
    init_dist();
    BaseSocialLogin = class extends WebPlugin {
      constructor() {
        super();
      }
      parseJwt(token) {
        const base64Url = token.split(".")[1];
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        const jsonPayload = decodeURIComponent(atob(base64).split("").map((c) => {
          return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(""));
        return JSON.parse(jsonPayload);
      }
      async loadScript(src) {
        return new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = src;
          script.async = true;
          script.onload = () => {
            resolve();
          };
          script.onerror = reject;
          document.body.appendChild(script);
        });
      }
    };
    BaseSocialLogin.OAUTH_STATE_KEY = "social_login_oauth_pending";
  }
});

// node_modules/@capgo/capacitor-social-login/dist/esm/apple-provider.js
var AppleSocialLogin;
var init_apple_provider = __esm({
  "node_modules/@capgo/capacitor-social-login/dist/esm/apple-provider.js"() {
    init_base();
    AppleSocialLogin = class extends BaseSocialLogin {
      constructor() {
        super(...arguments);
        this.clientId = null;
        this.redirectUrl = null;
        this.scriptLoaded = false;
        this.scriptUrl = "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js";
      }
      async initialize(clientId, redirectUrl) {
        this.clientId = clientId;
        this.redirectUrl = redirectUrl || null;
        if (clientId) {
          await this.loadAppleScript();
        }
      }
      async login(options) {
        if (!this.clientId) {
          throw new Error("Apple Client ID not set. Call initialize() first.");
        }
        if (!this.scriptLoaded) {
          throw new Error("Apple Sign-In script not loaded.");
        }
        return new Promise((resolve, reject) => {
          var _a;
          AppleID.auth.init({
            clientId: this.clientId,
            scope: ((_a = options.scopes) === null || _a === void 0 ? void 0 : _a.join(" ")) || "name email",
            redirectURI: this.redirectUrl || window.location.href,
            state: options.state,
            nonce: options.nonce,
            usePopup: true
          });
          AppleID.auth.signIn().then((res) => {
            var _a2, _b, _c, _d, _e;
            const result = {
              profile: {
                user: res.user || "",
                email: ((_a2 = res.user) === null || _a2 === void 0 ? void 0 : _a2.email) || null,
                givenName: ((_c = (_b = res.user) === null || _b === void 0 ? void 0 : _b.name) === null || _c === void 0 ? void 0 : _c.firstName) || null,
                familyName: ((_e = (_d = res.user) === null || _d === void 0 ? void 0 : _d.name) === null || _e === void 0 ? void 0 : _e.lastName) || null
              },
              accessToken: {
                token: res.authorization.id_token || ""
              },
              idToken: res.authorization.code || null
            };
            resolve({ provider: "apple", result });
          }).catch((error) => {
            reject(error);
          });
        });
      }
      async logout() {
        console.log("Apple logout: Session should be managed on the client side");
      }
      async isLoggedIn() {
        console.log("Apple login status should be managed on the client side");
        return { isLoggedIn: false };
      }
      async getAuthorizationCode() {
        console.log("Apple authorization code should be stored during login");
        throw new Error("Apple authorization code not available");
      }
      async refresh() {
        console.log("Apple refresh not available on web");
      }
      async loadAppleScript() {
        if (this.scriptLoaded)
          return;
        return this.loadScript(this.scriptUrl).then(() => {
          this.scriptLoaded = true;
        });
      }
    };
  }
});

// node_modules/@capgo/capacitor-social-login/dist/esm/facebook-provider.js
var FacebookSocialLogin;
var init_facebook_provider = __esm({
  "node_modules/@capgo/capacitor-social-login/dist/esm/facebook-provider.js"() {
    init_base();
    FacebookSocialLogin = class extends BaseSocialLogin {
      constructor() {
        super(...arguments);
        this.appId = null;
        this.scriptLoaded = false;
      }
      async initialize(appId) {
        this.appId = appId;
        if (appId) {
          await this.loadFacebookScript();
          FB.init({
            appId: this.appId,
            version: "v17.0",
            xfbml: true,
            cookie: true
          });
        }
      }
      async login(options) {
        if (!this.appId) {
          throw new Error("Facebook App ID not set. Call initialize() first.");
        }
        return new Promise((resolve, reject) => {
          FB.login((response) => {
            if (response.status === "connected") {
              FB.api("/me", { fields: "id,name,email,picture" }, (userInfo) => {
                var _a, _b;
                const result = {
                  accessToken: {
                    token: response.authResponse.accessToken,
                    userId: response.authResponse.userID
                  },
                  profile: {
                    userID: userInfo.id,
                    name: userInfo.name,
                    email: userInfo.email || null,
                    imageURL: ((_b = (_a = userInfo.picture) === null || _a === void 0 ? void 0 : _a.data) === null || _b === void 0 ? void 0 : _b.url) || null,
                    friendIDs: [],
                    birthday: null,
                    ageRange: null,
                    gender: null,
                    location: null,
                    hometown: null,
                    profileURL: null
                  },
                  idToken: null
                };
                resolve({ provider: "facebook", result });
              });
            } else {
              reject(new Error("Facebook login failed"));
            }
          }, { scope: options.permissions.join(",") });
        });
      }
      async logout() {
        return new Promise((resolve) => {
          FB.logout(() => resolve());
        });
      }
      async isLoggedIn() {
        return new Promise((resolve) => {
          FB.getLoginStatus((response) => {
            resolve({ isLoggedIn: response.status === "connected" });
          });
        });
      }
      async getAuthorizationCode() {
        return new Promise((resolve, reject) => {
          FB.getLoginStatus((response) => {
            var _a;
            if (response.status === "connected") {
              resolve({ jwt: ((_a = response.authResponse) === null || _a === void 0 ? void 0 : _a.accessToken) || "" });
            } else {
              reject(new Error("No Facebook authorization code available"));
            }
          });
        });
      }
      async refresh(options) {
        await this.login(options);
      }
      async loadFacebookScript() {
        if (this.scriptLoaded)
          return;
        return this.loadScript("https://connect.facebook.net/en_US/sdk.js").then(() => {
          this.scriptLoaded = true;
        });
      }
    };
  }
});

// node_modules/@capgo/capacitor-social-login/dist/esm/google-provider.js
var GoogleSocialLogin;
var init_google_provider = __esm({
  "node_modules/@capgo/capacitor-social-login/dist/esm/google-provider.js"() {
    init_base();
    GoogleSocialLogin = class extends BaseSocialLogin {
      constructor() {
        super(...arguments);
        this.clientId = null;
        this.loginType = "online";
        this.GOOGLE_TOKEN_REQUEST_URL = "https://www.googleapis.com/oauth2/v3/tokeninfo";
        this.GOOGLE_STATE_KEY = "capgo_social_login_google_state";
      }
      async initialize(clientId, mode, hostedDomain) {
        this.clientId = clientId;
        if (mode) {
          this.loginType = mode;
        }
        this.hostedDomain = hostedDomain;
      }
      async login(options) {
        if (!this.clientId) {
          throw new Error("Google Client ID not set. Call initialize() first.");
        }
        let scopes = options.scopes || [];
        if (scopes.length > 0) {
          if (!scopes.includes("https://www.googleapis.com/auth/userinfo.email")) {
            scopes.push("https://www.googleapis.com/auth/userinfo.email");
          }
          if (!scopes.includes("https://www.googleapis.com/auth/userinfo.profile")) {
            scopes.push("https://www.googleapis.com/auth/userinfo.profile");
          }
          if (!scopes.includes("openid")) {
            scopes.push("openid");
          }
        } else {
          scopes = [
            "https://www.googleapis.com/auth/userinfo.email",
            "https://www.googleapis.com/auth/userinfo.profile",
            "openid"
          ];
        }
        const nonce = options.nonce || Math.random().toString(36).substring(2);
        return this.traditionalOAuth({
          scopes,
          nonce,
          hostedDomain: this.hostedDomain
        });
      }
      async logout() {
        if (this.loginType === "offline") {
          return Promise.reject("Offline login doesn't store tokens. logout is not available");
        }
        const state = this.getGoogleState();
        if (!state)
          return;
        await this.rawLogoutGoogle(state.accessToken);
      }
      async isLoggedIn() {
        if (this.loginType === "offline") {
          return Promise.reject("Offline login doesn't store tokens. isLoggedIn is not available");
        }
        const state = this.getGoogleState();
        if (!state)
          return { isLoggedIn: false };
        try {
          const isValidAccessToken = await this.accessTokenIsValid(state.accessToken);
          const isValidIdToken = this.idTokenValid(state.idToken);
          if (isValidAccessToken && isValidIdToken) {
            return { isLoggedIn: true };
          } else {
            try {
              await this.rawLogoutGoogle(state.accessToken, false);
            } catch (e) {
              console.error("Access token is not valid, but cannot logout", e);
            }
            return { isLoggedIn: false };
          }
        } catch (e) {
          return Promise.reject(e);
        }
      }
      async getAuthorizationCode() {
        if (this.loginType === "offline") {
          return Promise.reject("Offline login doesn't store tokens. getAuthorizationCode is not available");
        }
        const state = this.getGoogleState();
        if (!state)
          throw new Error("No Google authorization code available");
        try {
          const isValidAccessToken = await this.accessTokenIsValid(state.accessToken);
          const isValidIdToken = this.idTokenValid(state.idToken);
          if (isValidAccessToken && isValidIdToken) {
            return { accessToken: state.accessToken, jwt: state.idToken };
          } else {
            try {
              await this.rawLogoutGoogle(state.accessToken, false);
            } catch (e) {
              console.error("Access token is not valid, but cannot logout", e);
            }
            throw new Error("No Google authorization code available");
          }
        } catch (e) {
          return Promise.reject(e);
        }
      }
      async refresh() {
        return Promise.reject("Not implemented");
      }
      handleOAuthRedirect(url) {
        const paramsRaw = url.searchParams;
        const code = paramsRaw.get("code");
        if (code && paramsRaw.has("scope")) {
          return {
            provider: "google",
            result: {
              serverAuthCode: code,
              responseType: "offline"
            }
          };
        }
        const hash = url.hash.substring(1);
        console.log("handleOAuthRedirect", url.hash);
        if (!hash)
          return null;
        console.log("handleOAuthRedirect ok");
        const params = new URLSearchParams(hash);
        const accessToken = params.get("access_token");
        const idToken = params.get("id_token");
        if (accessToken && idToken) {
          localStorage.removeItem(BaseSocialLogin.OAUTH_STATE_KEY);
          const profile = this.parseJwt(idToken);
          return {
            provider: "google",
            result: {
              accessToken: {
                token: accessToken
              },
              idToken,
              profile: {
                email: profile.email || null,
                familyName: profile.family_name || null,
                givenName: profile.given_name || null,
                id: profile.sub || null,
                name: profile.name || null,
                imageUrl: profile.picture || null
              },
              responseType: "online"
            }
          };
        }
        return null;
      }
      async accessTokenIsValid(accessToken) {
        const url = `${this.GOOGLE_TOKEN_REQUEST_URL}?access_token=${encodeURIComponent(accessToken)}`;
        try {
          const response = await fetch(url);
          if (!response.ok) {
            console.log(`Invalid response from ${this.GOOGLE_TOKEN_REQUEST_URL}. Response not successful. Status code: ${response.status}. Assuming that the token is not valid`);
            return false;
          }
          const responseBody = await response.text();
          if (!responseBody) {
            console.error(`Invalid response from ${this.GOOGLE_TOKEN_REQUEST_URL}. Response body is null`);
            throw new Error(`Invalid response from ${this.GOOGLE_TOKEN_REQUEST_URL}. Response body is null`);
          }
          let jsonObject;
          try {
            jsonObject = JSON.parse(responseBody);
          } catch (e) {
            console.error(`Invalid response from ${this.GOOGLE_TOKEN_REQUEST_URL}. Response body is not valid JSON. Error: ${e}`);
            throw new Error(`Invalid response from ${this.GOOGLE_TOKEN_REQUEST_URL}. Response body is not valid JSON. Error: ${e}`);
          }
          const expiresInStr = jsonObject["expires_in"];
          if (expiresInStr === void 0 || expiresInStr === null) {
            console.error(`Invalid response from ${this.GOOGLE_TOKEN_REQUEST_URL}. Response JSON does not include 'expires_in'.`);
            throw new Error(`Invalid response from ${this.GOOGLE_TOKEN_REQUEST_URL}. Response JSON does not include 'expires_in'.`);
          }
          let expiresInInt;
          try {
            expiresInInt = parseInt(expiresInStr, 10);
            if (isNaN(expiresInInt)) {
              throw new Error(`'expires_in' is not a valid integer`);
            }
          } catch (e) {
            console.error(`Invalid response from ${this.GOOGLE_TOKEN_REQUEST_URL}. 'expires_in': ${expiresInStr} is not a valid integer. Error: ${e}`);
            throw new Error(`Invalid response from ${this.GOOGLE_TOKEN_REQUEST_URL}. 'expires_in': ${expiresInStr} is not a valid integer. Error: ${e}`);
          }
          return expiresInInt > 5;
        } catch (error) {
          console.error(error);
          throw error;
        }
      }
      idTokenValid(idToken) {
        try {
          const parsed = this.parseJwt(idToken);
          const currentTime = Math.ceil(Date.now() / 1e3) + 5;
          return parsed.exp && currentTime < parsed.exp;
        } catch (e) {
          return false;
        }
      }
      async rawLogoutGoogle(accessToken, tokenValid = null) {
        if (tokenValid === null) {
          tokenValid = await this.accessTokenIsValid(accessToken);
        }
        if (tokenValid === true) {
          return new Promise((resolve, reject) => {
            try {
              google.accounts.oauth2.revoke(accessToken, async () => {
                this.clearStateGoogle();
                resolve();
              });
            } catch (e) {
              reject(e);
            }
          });
        } else {
          this.clearStateGoogle();
          return;
        }
      }
      persistStateGoogle(accessToken, idToken) {
        try {
          window.localStorage.setItem(this.GOOGLE_STATE_KEY, JSON.stringify({ accessToken, idToken }));
        } catch (e) {
          console.error("Cannot persist state google", e);
        }
      }
      clearStateGoogle() {
        try {
          window.localStorage.removeItem(this.GOOGLE_STATE_KEY);
        } catch (e) {
          console.error("Cannot clear state google", e);
        }
      }
      getGoogleState() {
        try {
          const state = window.localStorage.getItem(this.GOOGLE_STATE_KEY);
          if (!state)
            return null;
          const { accessToken, idToken } = JSON.parse(state);
          return { accessToken, idToken };
        } catch (e) {
          console.error("Cannot get state google", e);
          return null;
        }
      }
      async traditionalOAuth({ scopes, hostedDomain, nonce }) {
        const uniqueScopes = [.../* @__PURE__ */ new Set([...scopes || [], "openid"])];
        const params = new URLSearchParams(Object.assign(Object.assign({ client_id: this.clientId, redirect_uri: window.location.href, response_type: this.loginType === "offline" ? "code" : "token id_token", scope: uniqueScopes.join(" ") }, nonce && { nonce }), { include_granted_scopes: "true", state: "popup" }));
        if (hostedDomain !== void 0) {
          params.append("hd", hostedDomain);
        }
        const url = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
        const width = 500;
        const height = 600;
        const left = window.screenX + (window.outerWidth - width) / 2;
        const top = window.screenY + (window.outerHeight - height) / 2;
        localStorage.setItem(BaseSocialLogin.OAUTH_STATE_KEY, "true");
        const popup = window.open(url, "Google Sign In", `width=${width},height=${height},left=${left},top=${top},popup=1`);
        return new Promise((resolve, reject) => {
          if (!popup) {
            reject(new Error("Failed to open popup"));
            return;
          }
          const handleMessage = (event) => {
            var _a, _b, _c;
            if (event.origin !== window.location.origin || ((_b = (_a = event.data) === null || _a === void 0 ? void 0 : _a.source) === null || _b === void 0 ? void 0 : _b.startsWith("angular")))
              return;
            if (((_c = event.data) === null || _c === void 0 ? void 0 : _c.type) === "oauth-response") {
              window.removeEventListener("message", handleMessage);
              if (this.loginType === "online") {
                const { accessToken, idToken } = event.data;
                if (accessToken && idToken) {
                  const profile = this.parseJwt(idToken);
                  this.persistStateGoogle(accessToken.token, idToken);
                  resolve({
                    provider: "google",
                    result: {
                      accessToken: {
                        token: accessToken.token
                      },
                      idToken,
                      profile: {
                        email: profile.email || null,
                        familyName: profile.family_name || null,
                        givenName: profile.given_name || null,
                        id: profile.sub || null,
                        name: profile.name || null,
                        imageUrl: profile.picture || null
                      },
                      responseType: "online"
                    }
                  });
                }
              } else {
                const { serverAuthCode } = event.data;
                resolve({
                  provider: "google",
                  result: {
                    responseType: "offline",
                    serverAuthCode
                  }
                });
              }
            } else {
              reject(new Error("Login failed"));
            }
          };
          window.addEventListener("message", handleMessage);
          setTimeout(() => {
            window.removeEventListener("message", handleMessage);
            popup.close();
            reject(new Error("OAuth timeout"));
          }, 3e5);
        });
      }
    };
  }
});

// node_modules/@capgo/capacitor-social-login/dist/esm/web.js
var web_exports = {};
__export(web_exports, {
  SocialLoginWeb: () => SocialLoginWeb
});
var SocialLoginWeb;
var init_web = __esm({
  "node_modules/@capgo/capacitor-social-login/dist/esm/web.js"() {
    init_dist();
    init_apple_provider();
    init_facebook_provider();
    init_google_provider();
    SocialLoginWeb = class _SocialLoginWeb extends WebPlugin {
      constructor() {
        var _a;
        super();
        this.googleProvider = new GoogleSocialLogin();
        this.appleProvider = new AppleSocialLogin();
        this.facebookProvider = new FacebookSocialLogin();
        if (localStorage.getItem(_SocialLoginWeb.OAUTH_STATE_KEY)) {
          console.log("OAUTH_STATE_KEY found");
          const result = this.handleOAuthRedirect();
          if (result) {
            (_a = window.opener) === null || _a === void 0 ? void 0 : _a.postMessage(Object.assign({ type: "oauth-response" }, result.result), window.location.origin);
            window.close();
          }
        }
      }
      handleOAuthRedirect() {
        const url = new URL(window.location.href);
        return this.googleProvider.handleOAuthRedirect(url);
      }
      async initialize(options) {
        var _a, _b, _c;
        const initPromises = [];
        if ((_a = options.google) === null || _a === void 0 ? void 0 : _a.webClientId) {
          initPromises.push(this.googleProvider.initialize(options.google.webClientId, options.google.mode, options.google.hostedDomain));
        }
        if ((_b = options.apple) === null || _b === void 0 ? void 0 : _b.clientId) {
          initPromises.push(this.appleProvider.initialize(options.apple.clientId, options.apple.redirectUrl));
        }
        if ((_c = options.facebook) === null || _c === void 0 ? void 0 : _c.appId) {
          initPromises.push(this.facebookProvider.initialize(options.facebook.appId));
        }
        await Promise.all(initPromises);
      }
      async login(options) {
        switch (options.provider) {
          case "google":
            return this.googleProvider.login(options.options);
          case "apple":
            return this.appleProvider.login(options.options);
          case "facebook":
            return this.facebookProvider.login(options.options);
          default:
            throw new Error(`Login for ${options.provider} is not implemented on web`);
        }
      }
      async logout(options) {
        switch (options.provider) {
          case "google":
            return this.googleProvider.logout();
          case "apple":
            return this.appleProvider.logout();
          case "facebook":
            return this.facebookProvider.logout();
          default:
            throw new Error(`Logout for ${options.provider} is not implemented`);
        }
      }
      async isLoggedIn(options) {
        switch (options.provider) {
          case "google":
            return this.googleProvider.isLoggedIn();
          case "apple":
            return this.appleProvider.isLoggedIn();
          case "facebook":
            return this.facebookProvider.isLoggedIn();
          default:
            throw new Error(`isLoggedIn for ${options.provider} is not implemented`);
        }
      }
      async getAuthorizationCode(options) {
        switch (options.provider) {
          case "google":
            return this.googleProvider.getAuthorizationCode();
          case "apple":
            return this.appleProvider.getAuthorizationCode();
          case "facebook":
            return this.facebookProvider.getAuthorizationCode();
          default:
            throw new Error(`getAuthorizationCode for ${options.provider} is not implemented`);
        }
      }
      async refresh(options) {
        switch (options.provider) {
          case "google":
            return this.googleProvider.refresh();
          case "apple":
            return this.appleProvider.refresh();
          case "facebook":
            return this.facebookProvider.refresh(options.options);
          default:
            throw new Error(`Refresh for ${options.provider} is not implemented`);
        }
      }
    };
    SocialLoginWeb.OAUTH_STATE_KEY = "social_login_oauth_pending";
  }
});

// node_modules/@capgo/capacitor-social-login/dist/esm/index.js
init_dist();
var SocialLogin = registerPlugin("SocialLogin", {
  web: () => Promise.resolve().then(() => (init_web(), web_exports)).then((m) => new m.SocialLoginWeb())
});
export {
  SocialLogin
};
/*! Bundled license information:

@capacitor/core/dist/index.js:
  (*! Capacitor: https://capacitorjs.com/ - MIT License *)
*/
