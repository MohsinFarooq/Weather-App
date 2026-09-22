export const GeoErrorType = {
  PERMISSION_DENIED: "PERMISSION_DENIED",
  POSITION_UNAVAILABLE: "POSITION_UNAVAILABLE",
  TIMEOUT: "TIMEOUT",
  UNSUPPORTED: "UNSUPPORTED",
};

export function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject({ type: GeoErrorType.UNSUPPORTED });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({ lat: position.coords.latitude, lon: position.coords.longitude });
      },
      (error) => {
        let type = GeoErrorType.POSITION_UNAVAILABLE;
        if (error.code === error.PERMISSION_DENIED) type = GeoErrorType.PERMISSION_DENIED;
        else if (error.code === error.TIMEOUT) type = GeoErrorType.TIMEOUT;
        reject({ type, message: error.message });
      },
      { timeout: 8000, maximumAge: 600000 }
    );
  });
}
