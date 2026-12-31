import axios from 'axios'
import {
  isObject,
  isPlainObject,
  mapKeys,
  mapValues,
  omitBy,
  pickBy,
  startsWith,
} from 'lodash'
import pluralize from 'pluralize'

// The most entries Strapi 5 gives per request, unless its own settings differ
const MAX_PAGE_SIZE = 100

const EVERYTHING = '*'
const EMPTY_LIST = 'empty list'

const OLD_NAMES = {
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  publishedAt: 'published_at',
}

const isFile = value => isPlainObject(value) && 'mime' in value
const isEntry = value =>
  isPlainObject(value) && 'documentId' in value && !isFile(value)
const isComponent = value =>
  isPlainObject(value) && typeof value.id === 'number' && !isEntry(value)

/**
 * Fetch a content type or a single type from Strapi 5 and give its entries the
 * shape they have in Strapi 3, so that the same queries work with both.
 */
module.exports = async ({
  apiURL,
  contentType = '',
  singleType = '',
  accessToken,
  queryLimit,
  createId,
  reporter,
}) => {
  const type = singleType || contentType
  const { name, params } = isObject(type) ? type : { name: type }
  const endpoint = `${apiURL}/api/${singleType ? name : pluralize(name)}`

  reporter.info(`Starting to fetch data from Strapi - ${endpoint}`)

  const fetchEntries = async populate => {
    const get = query => {
      const ownQuery = encodeURI([...toQuery(populate), ...query].join('&'))
      const url = `${endpoint}?${ownQuery}${params ? `&${params}` : ''}`
      return request(url, accessToken)
    }

    if (singleType) {
      const { data } = await get([])
      return [data]
    }

    const entries = []
    for (let page = 1, pageCount = 1; page <= pageCount; page++) {
      const { data, meta } = await get([
        // Without an order, publishing an entry again moves it to the end
        `sort[0]=createdAt:asc`,
        `sort[1]=documentId:asc`,
        `pagination[page]=${page}`,
        `pagination[pageSize]=${Math.min(queryLimit, MAX_PAGE_SIZE)}`,
        // Without it, Strapi can be set to leave out the number of pages
        `pagination[withCount]=true`,
      ])
      entries.push(...data)
      pageCount = meta.pagination.pageCount
    }
    return entries
  }

  // Strapi 5 leaves out relations, components and files that a request does not
  // name, so go one level deeper until an answer has nothing more to name.
  let populate = EVERYTHING
  let entries = await fetchEntries(populate)
  let deeper = addLevel(populate, entries)
  while (JSON.stringify(deeper) !== JSON.stringify(populate)) {
    populate = deeper
    entries = await fetchEntries(populate)
    deeper = addLevel(populate, entries)
  }

  return entries.map(entry => toStrapi3(entry, populate, createId))
}

const request = async (url, accessToken) => {
  const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
  try {
    return (await axios(url, { headers })).data
  } catch (e) {
    // The error of axios holds the access token, which must not reach the log
    const { error } = (e.response && e.response.data) || {}
    const reason = error ? `${e.message}, ${error.message}` : e.message
    throw new Error(`${reason}: ${url}`)
  }
}

/**
 * Name the relations, components and files that the objects hold, and ask for
 * everything inside them.
 *
 * @param {object|string} populate - What the objects were fetched with
 * @param {object[]} objects - Entries or components
 * @param {number} depth - How many entries the values of the objects are in
 * @returns {object|string} What to fetch the objects with next
 */
const addLevel = (populate, objects, depth = 1) => {
  if (isObject(populate)) {
    return mapValues(populate, (inner, key) => {
      const values = valuesOf(objects, key)
      return addLevel(inner, values, values.some(isEntry) ? depth + 1 : depth)
    })
  }
  if (populate !== EVERYTHING) {
    return populate
  }

  const fields = {}
  objects.forEach(object => {
    Object.keys(object).forEach(key => {
      const values = valuesOf([object], key)
      if (values.some(isFile) || (values.some(isEntry) && depth > 1)) {
        fields[key] = true
      } else if (values.some(isEntry) || values.some(isComponent)) {
        fields[key] = EVERYTHING
      } else if (Array.isArray(object[key]) && !object[key].length) {
        fields[key] = fields[key] || EMPTY_LIST
      }
    })
  })
  const isDeeper = Object.keys(fields).some(key => fields[key] === EVERYTHING)
  return isDeeper ? fields : EVERYTHING
}

const valuesOf = (objects, key) =>
  objects
    .reduce((values, object) => values.concat(object[key]), [])
    .filter(isPlainObject)

const toQuery = (populate, path = 'populate') => {
  if (!isObject(populate)) {
    return [`${path}=${populate}`]
  }
  // Only what holds something somewhere can be told from a plain field
  const named = pickBy(populate, inner => inner !== EMPTY_LIST)
  return Object.keys(named).reduce((query, key) => {
    const field = `${path}[${key}]`
    const isNested = named[key] !== true
    return query.concat(
      toQuery(named[key], isNested ? `${field}[populate]` : field)
    )
  }, [])
}

/**
 * Give a value its Strapi 3 shape. A related entry is whole, but of its own
 * relations it has only the id of a single one and nothing of a list.
 */
const toStrapi3 = (value, populate = {}, createId, depth = 0) => {
  if (Array.isArray(value)) {
    return value.map(item => toStrapi3(item, populate, createId, depth))
  }
  if (isFile(value)) {
    return renameKeys(value, createId)
  }
  if (isEntry(value) && depth > 1) {
    return createId(value.documentId)
  }
  if (isEntry(value)) {
    const fields = convertFields(value, populate, createId, depth + 1)
    return renameKeys(fields, createId)
  }
  if (isComponent(value)) {
    return convertFields(value, populate, createId, depth)
  }
  return value
}

const convertFields = (object, populate, createId, depth) => {
  const emptyLists = pickBy(populate, inner => inner === EMPTY_LIST)
  const fields = omitBy(
    { ...mapValues(emptyLists, () => []), ...object },
    (field, key) =>
      startsWith(key, '__') ||
      (depth > 1 && Array.isArray(field) && field.every(isEntry))
  )
  return mapValues(fields, (field, key) =>
    toStrapi3(field, populate[key], createId, depth)
  )
}

const renameKeys = (document, createId) => ({
  ...mapKeys(document, (value, key) => OLD_NAMES[key] || key),
  id: createId(document.documentId),
})
