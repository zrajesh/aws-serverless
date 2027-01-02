// Viewer request on the S3 behavior only: send app routes like /details/x to
// index.html so React Router handles them. Paths with a file extension pass through.
function handler(event) {
  var request = event.request;
  if (request.uri.indexOf(".") === -1) request.uri = "/index.html";
  return request;
}
