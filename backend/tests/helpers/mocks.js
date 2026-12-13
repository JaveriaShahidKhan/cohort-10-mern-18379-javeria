// Small request/response doubles so controllers and middleware can be tested
// without starting a server or touching a database.

function createResponse() {
  const response = {
    statusCode: 200,
    body: undefined,
    finished: false,
    headersSent: false,
    // A test can set this to be told when the handler has written its response.
    done: null,
  };

  const finish = () => {
    response.finished = true;
    if (response.done) response.done();
  };

  response.status = (code) => {
    response.statusCode = code;
    return response;
  };
  response.json = (payload) => {
    response.body = payload;
    finish();
    return response;
  };
  response.end = () => {
    finish();
    return response;
  };

  return response;
}

function createRequest({ body = {}, params = {}, query = {}, headers = {}, user, log } = {}) {
  return {
    body,
    params,
    query,
    headers,
    user,
    log: log ?? { info() {}, warn() {}, error() {}, debug() {} },
  };
}

module.exports = { createRequest, createResponse };
