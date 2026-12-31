'use strict';

var _extends2 = require('babel-runtime/helpers/extends');

var _extends3 = _interopRequireDefault(_extends2);

var _keys = require('babel-runtime/core-js/object/keys');

var _keys2 = _interopRequireDefault(_keys);

var _stringify = require('babel-runtime/core-js/json/stringify');

var _stringify2 = _interopRequireDefault(_stringify);

var _regenerator = require('babel-runtime/regenerator');

var _regenerator2 = _interopRequireDefault(_regenerator);

var _toConsumableArray2 = require('babel-runtime/helpers/toConsumableArray');

var _toConsumableArray3 = _interopRequireDefault(_toConsumableArray2);

var _asyncToGenerator2 = require('babel-runtime/helpers/asyncToGenerator');

var _asyncToGenerator3 = _interopRequireDefault(_asyncToGenerator2);

var _axios = require('axios');

var _axios2 = _interopRequireDefault(_axios);

var _lodash = require('lodash');

var _pluralize = require('pluralize');

var _pluralize2 = _interopRequireDefault(_pluralize);

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

// The most entries Strapi 5 gives per request, unless its own settings differ
var MAX_PAGE_SIZE = 100;

var EVERYTHING = '*';
var EMPTY_LIST = 'empty list';

var OLD_NAMES = {
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  publishedAt: 'published_at'
};

var isFile = function isFile(value) {
  return (0, _lodash.isPlainObject)(value) && 'mime' in value;
};
var isEntry = function isEntry(value) {
  return (0, _lodash.isPlainObject)(value) && 'documentId' in value && !isFile(value);
};
var isComponent = function isComponent(value) {
  return (0, _lodash.isPlainObject)(value) && typeof value.id === 'number' && !isEntry(value);
};

/**
 * Fetch a content type or a single type from Strapi 5 and give its entries the
 * shape they have in Strapi 3, so that the same queries work with both.
 */
module.exports = function () {
  var _ref = (0, _asyncToGenerator3.default)( /*#__PURE__*/_regenerator2.default.mark(function _callee2(_ref2) {
    var apiURL = _ref2.apiURL,
        _ref2$contentType = _ref2.contentType,
        contentType = _ref2$contentType === undefined ? '' : _ref2$contentType,
        _ref2$singleType = _ref2.singleType,
        singleType = _ref2$singleType === undefined ? '' : _ref2$singleType,
        accessToken = _ref2.accessToken,
        queryLimit = _ref2.queryLimit,
        createId = _ref2.createId,
        reporter = _ref2.reporter;

    var type, _ref3, name, params, endpoint, fetchEntries, populate, entries, deeper;

    return _regenerator2.default.wrap(function _callee2$(_context2) {
      while (1) {
        switch (_context2.prev = _context2.next) {
          case 0:
            type = singleType || contentType;
            _ref3 = (0, _lodash.isObject)(type) ? type : { name: type }, name = _ref3.name, params = _ref3.params;
            endpoint = apiURL + '/api/' + (singleType ? name : (0, _pluralize2.default)(name));


            reporter.info('Starting to fetch data from Strapi - ' + endpoint);

            fetchEntries = function () {
              var _ref4 = (0, _asyncToGenerator3.default)( /*#__PURE__*/_regenerator2.default.mark(function _callee(populate) {
                var get, _ref5, data, entries, page, pageCount, _ref6, _data, meta;

                return _regenerator2.default.wrap(function _callee$(_context) {
                  while (1) {
                    switch (_context.prev = _context.next) {
                      case 0:
                        get = function get(query) {
                          var ownQuery = encodeURI([].concat((0, _toConsumableArray3.default)(toQuery(populate)), (0, _toConsumableArray3.default)(query)).join('&'));
                          var url = endpoint + '?' + ownQuery + (params ? '&' + params : '');
                          return request(url, accessToken);
                        };

                        if (!singleType) {
                          _context.next = 7;
                          break;
                        }

                        _context.next = 4;
                        return get([]);

                      case 4:
                        _ref5 = _context.sent;
                        data = _ref5.data;
                        return _context.abrupt('return', [data]);

                      case 7:
                        entries = [];
                        page = 1, pageCount = 1;

                      case 9:
                        if (!(page <= pageCount)) {
                          _context.next = 20;
                          break;
                        }

                        _context.next = 12;
                        return get([
                        // Without an order, publishing an entry again moves it to the end
                        'sort[0]=createdAt:asc', 'sort[1]=documentId:asc', 'pagination[page]=' + page, 'pagination[pageSize]=' + Math.min(queryLimit, MAX_PAGE_SIZE),
                        // Without it, Strapi can be set to leave out the number of pages
                        'pagination[withCount]=true']);

                      case 12:
                        _ref6 = _context.sent;
                        _data = _ref6.data;
                        meta = _ref6.meta;

                        entries.push.apply(entries, (0, _toConsumableArray3.default)(_data));
                        pageCount = meta.pagination.pageCount;

                      case 17:
                        page++;
                        _context.next = 9;
                        break;

                      case 20:
                        return _context.abrupt('return', entries);

                      case 21:
                      case 'end':
                        return _context.stop();
                    }
                  }
                }, _callee, undefined);
              }));

              return function fetchEntries(_x2) {
                return _ref4.apply(this, arguments);
              };
            }();

            // Strapi 5 leaves out relations, components and files that a request does not
            // name, so go one level deeper until an answer has nothing more to name.


            populate = EVERYTHING;
            _context2.next = 8;
            return fetchEntries(populate);

          case 8:
            entries = _context2.sent;
            deeper = addLevel(populate, entries);

          case 10:
            if (!((0, _stringify2.default)(deeper) !== (0, _stringify2.default)(populate))) {
              _context2.next = 18;
              break;
            }

            populate = deeper;
            _context2.next = 14;
            return fetchEntries(populate);

          case 14:
            entries = _context2.sent;

            deeper = addLevel(populate, entries);
            _context2.next = 10;
            break;

          case 18:
            return _context2.abrupt('return', entries.map(function (entry) {
              return toStrapi3(entry, populate, createId);
            }));

          case 19:
          case 'end':
            return _context2.stop();
        }
      }
    }, _callee2, undefined);
  }));

  return function (_x) {
    return _ref.apply(this, arguments);
  };
}();

var request = function () {
  var _ref7 = (0, _asyncToGenerator3.default)( /*#__PURE__*/_regenerator2.default.mark(function _callee3(url, accessToken) {
    var headers, _ref8, error, reason;

    return _regenerator2.default.wrap(function _callee3$(_context3) {
      while (1) {
        switch (_context3.prev = _context3.next) {
          case 0:
            headers = accessToken ? { Authorization: 'Bearer ' + accessToken } : {};
            _context3.prev = 1;
            _context3.next = 4;
            return (0, _axios2.default)(url, { headers: headers });

          case 4:
            return _context3.abrupt('return', _context3.sent.data);

          case 7:
            _context3.prev = 7;
            _context3.t0 = _context3['catch'](1);

            // The error of axios holds the access token, which must not reach the log
            _ref8 = _context3.t0.response && _context3.t0.response.data || {}, error = _ref8.error;
            reason = error ? _context3.t0.message + ', ' + error.message : _context3.t0.message;
            throw new Error(reason + ': ' + url);

          case 12:
          case 'end':
            return _context3.stop();
        }
      }
    }, _callee3, undefined, [[1, 7]]);
  }));

  return function request(_x3, _x4) {
    return _ref7.apply(this, arguments);
  };
}();

/**
 * Name the relations, components and files that the objects hold, and ask for
 * everything inside them.
 *
 * @param {object|string} populate - What the objects were fetched with
 * @param {object[]} objects - Entries or components
 * @param {number} depth - How many entries the values of the objects are in
 * @returns {object|string} What to fetch the objects with next
 */
var addLevel = function addLevel(populate, objects) {
  var depth = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : 1;

  if ((0, _lodash.isObject)(populate)) {
    return (0, _lodash.mapValues)(populate, function (inner, key) {
      var values = valuesOf(objects, key);
      return addLevel(inner, values, values.some(isEntry) ? depth + 1 : depth);
    });
  }
  if (populate !== EVERYTHING) {
    return populate;
  }

  var fields = {};
  objects.forEach(function (object) {
    (0, _keys2.default)(object).forEach(function (key) {
      var values = valuesOf([object], key);
      if (values.some(isFile) || values.some(isEntry) && depth > 1) {
        fields[key] = true;
      } else if (values.some(isEntry) || values.some(isComponent)) {
        fields[key] = EVERYTHING;
      } else if (Array.isArray(object[key]) && !object[key].length) {
        fields[key] = fields[key] || EMPTY_LIST;
      }
    });
  });
  var isDeeper = (0, _keys2.default)(fields).some(function (key) {
    return fields[key] === EVERYTHING;
  });
  return isDeeper ? fields : EVERYTHING;
};

var valuesOf = function valuesOf(objects, key) {
  return objects.reduce(function (values, object) {
    return values.concat(object[key]);
  }, []).filter(_lodash.isPlainObject);
};

var toQuery = function toQuery(populate) {
  var path = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 'populate';

  if (!(0, _lodash.isObject)(populate)) {
    return [path + '=' + populate];
  }
  // Only what holds something somewhere can be told from a plain field
  var named = (0, _lodash.pickBy)(populate, function (inner) {
    return inner !== EMPTY_LIST;
  });
  return (0, _keys2.default)(named).reduce(function (query, key) {
    var field = path + '[' + key + ']';
    var isNested = named[key] !== true;
    return query.concat(toQuery(named[key], isNested ? field + '[populate]' : field));
  }, []);
};

/**
 * Give a value its Strapi 3 shape. A related entry is whole, but of its own
 * relations it has only the id of a single one and nothing of a list.
 */
var toStrapi3 = function toStrapi3(value) {
  var populate = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
  var createId = arguments[2];
  var depth = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : 0;

  if (Array.isArray(value)) {
    return value.map(function (item) {
      return toStrapi3(item, populate, createId, depth);
    });
  }
  if (isFile(value)) {
    return renameKeys(value, createId);
  }
  if (isEntry(value) && depth > 1) {
    return createId(value.documentId);
  }
  if (isEntry(value)) {
    var fields = convertFields(value, populate, createId, depth + 1);
    return renameKeys(fields, createId);
  }
  if (isComponent(value)) {
    return convertFields(value, populate, createId, depth);
  }
  return value;
};

var convertFields = function convertFields(object, populate, createId, depth) {
  var emptyLists = (0, _lodash.pickBy)(populate, function (inner) {
    return inner === EMPTY_LIST;
  });
  var fields = (0, _lodash.omitBy)((0, _extends3.default)({}, (0, _lodash.mapValues)(emptyLists, function () {
    return [];
  }), object), function (field, key) {
    return (0, _lodash.startsWith)(key, '__') || depth > 1 && Array.isArray(field) && field.every(isEntry);
  });
  return (0, _lodash.mapValues)(fields, function (field, key) {
    return toStrapi3(field, populate[key], createId, depth);
  });
};

var renameKeys = function renameKeys(document, createId) {
  return (0, _extends3.default)({}, (0, _lodash.mapKeys)(document, function (value, key) {
    return OLD_NAMES[key] || key;
  }), {
    id: createId(document.documentId)
  });
};