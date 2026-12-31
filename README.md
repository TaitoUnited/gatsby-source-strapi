# gatsby-source-strapi

Source plugin for pulling documents into Gatsby from a Strapi API.

## Install

`npm install --save gatsby-source-strapi`

## How to use

```javascript
// In your gatsby-config.js
plugins: [
  {
    resolve: `gatsby-source-strapi`,
    options: {
      apiURL: `http://localhost:1337`,
      queryLimit: 1000, // Default to 100
      contentTypes: [`article`, `user`],
      //If using single types place them in this array.
      singleTypes: [`home-page`, `contact`],
      // Possibility to login with a strapi user, when content types are not publically available (optional).
      loginData: {
        identifier: "",
        password: "",
      },
    },
  },
]
```

### Strapi 5

The options above read Strapi 3. To read Strapi 5, set the version and an API token instead of `loginData`:

```javascript
options: {
  apiURL: `http://localhost:1337`,
  strapiVersion: 5, // Default to 3
  accessToken: process.env.STRAPI_TOKEN, // A read-only API token (optional)
  createId: documentId => documentId, // Gives an entry its id (optional)
  contentTypes: [`article`, `user`],
  singleTypes: [`home-page`, `contact`],
},
```

The nodes have the same shape as with Strapi 3, so the same queries work with both:

- `created_at`, `updated_at` and `published_at` keep their names. A field of your own named `publishedAt` needs a new name, since Strapi 5 uses it.
- `id` and `strapiId` come from the `documentId`, since the number that Strapi 5 calls `id` changes when an entry is published. `strapiId` is then text. Use `createId` if your queries need a number.
- A related entry has all its own fields. Of the entries that it points to itself, it has the id of a single one and leaves out lists.

Good to know:

- Strapi 5 gives only the relations, components and files that a request names. The plugin finds them in the answers, so it fetches a type again for each level of nested content.
- Entries come in the order they were created, at most 100 per request, whatever the `queryLimit`.
- Only published entries are fetched.
- An object in a JSON field that has a numeric `id` is taken for a component.
- A dynamic zone may hold components with plain fields and files. A relation or a component inside one stops the build, since Strapi 5 takes no request that names a field there.

## How to query

You can query Document nodes created from your Strapi API like the following:

```graphql
{
  allStrapiArticle {
    edges {
      node {
        id
        title
        content
      }
    }
  }
}
```

To query images you can do the following:

```graphql
{
  allStrapiArticle {
    edges {
      node {
        id
        singleImage {
         publicURL
        }
        multipleImages {
          localFile {
            publicURL
          }
        }
      }
    }
  }
}
```
