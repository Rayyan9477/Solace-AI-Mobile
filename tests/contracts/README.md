# What the servers say they take and give

Trimmed copies of the two services' interface descriptions, holding only the
addresses the app uses. `servers.contract.test.ts` checks the app's requests and
the imitated servers of the browser tests against them.

To refresh, with both services running:

    curl -o /tmp/users.json http://localhost:8001/openapi.json
    curl -o /tmp/chat.json http://localhost:8000/openapi.json
    node tests/contracts/trim.js /tmp/users.json /tmp/chat.json
    npx jest --coverage=false tests/contracts

What the app sends that the descriptions do not have yet is listed in `COMING`
in the test. When the backend adds one of them, the test fails until it is taken
off that list. An address the app starts to use has to be added to `trim.js`.
