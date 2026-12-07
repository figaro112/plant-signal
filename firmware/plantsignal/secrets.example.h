#pragma once
// Copy this file to secrets.h (ignored by Git) and fill in your values.

// Development: your PC's IPv4 from ipconfig, plain port 1883.
// Production: the server's domain name, port 8883, MQTT_USE_TLS 1.
#define MQTT_HOST     "192.168.43.20"
#define MQTT_PORT     1883
#define MQTT_USE_TLS  0

// This unit's MQTT password: the one you added with mosquitto_passwd for its
// device ID (PLANT_xxxxxx, printed at boot). The device ID is the username.
#define MQTT_PASSWORD "changeMe"

// Only used when MQTT_USE_TLS is 1: root certificate of the server's
// certificate chain. For Let's Encrypt that is ISRG Root X1; paste the PEM file
// from https://letsencrypt.org/certs/isrgrootx1.pem between the markers.
static const char MQTT_ROOT_CA[] = R"PEM(
-----BEGIN CERTIFICATE-----
PASTE THE CERTIFICATE HERE
-----END CERTIFICATE-----
)PEM";
