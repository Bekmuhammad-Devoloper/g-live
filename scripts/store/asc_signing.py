import argparse
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

import jwt
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

API = 'https://api.appstoreconnect.apple.com/v1'


def fail(message):
    print(f'::error::{message}', flush=True)
    sys.exit(1)


def token():
    with open(os.environ['ASC_KEY_PATH'], encoding='utf-8') as f:
        key = f.read()
    now = int(time.time())
    payload = {'iss': os.environ['ASC_ISSUER_ID'], 'iat': now, 'exp': now + 15 * 60, 'aud': 'appstoreconnect-v1'}
    return jwt.encode(payload, key, algorithm='ES256', headers={'kid': os.environ['ASC_KEY_ID'], 'typ': 'JWT'})


def call(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method, headers={
        'Authorization': f'Bearer {token()}',
        'Content-Type': 'application/json',
    })
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors='replace')
        fail(f'App Store Connect API {method} {path.split("?")[0]}: {e.code} {detail[:600]}')


def csr_for(key):
    req = x509.CertificateSigningRequestBuilder().subject_name(x509.Name([
        x509.NameAttribute(NameOID.COMMON_NAME, 'Germaniya Live CI'),
        x509.NameAttribute(NameOID.COUNTRY_NAME, 'UZ'),
    ])).sign(key, hashes.SHA256())
    return req.public_bytes(serialization.Encoding.PEM).decode()


def bundle_id(identifier, name):
    query = urllib.parse.urlencode({'filter[identifier]': identifier, 'limit': 200})
    for item in call('GET', f'/bundleIds?{query}').get('data', []):
        if item['attributes']['identifier'] == identifier:
            return item['id']
    created = call('POST', '/bundleIds', {'data': {'type': 'bundleIds', 'attributes': {
        'identifier': identifier, 'name': name, 'platform': 'IOS'}}})['data']
    print(f"Bundle ID {identifier} ro'yxatdan o'tkazildi")
    return created['id']


def save(path, data):
    with open(path, 'wb') as f:
        f.write(data)


def register(args):
    bid = bundle_id(args.bundle, args.name)
    print(f'Bundle ID {args.bundle}: {bid}')


def create(args):
    os.makedirs(args.out, exist_ok=True)
    ids_path = os.path.join(args.out, 'ids.json')
    ids = {}
    bid = bundle_id(args.bundle, args.name)
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    cert = call('POST', '/certificates', {'data': {'type': 'certificates', 'attributes': {
        'certificateType': 'DISTRIBUTION', 'csrContent': csr_for(key)}}})['data']
    ids['certificate'] = cert['id']
    save(ids_path, json.dumps(ids).encode())
    der = base64.b64decode(cert['attributes']['certificateContent'])
    save(os.path.join(args.out, 'cert.pem'), x509.load_der_x509_certificate(der).public_bytes(serialization.Encoding.PEM))
    save(os.path.join(args.out, 'key.pem'), key.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.TraditionalOpenSSL, serialization.NoEncryption()))

    name = f"Germaniya Live CI {os.environ.get('GITHUB_RUN_ID', int(time.time()))}"
    profile = call('POST', '/profiles', {'data': {
        'type': 'profiles',
        'attributes': {'name': name, 'profileType': 'IOS_APP_STORE'},
        'relationships': {
            'bundleId': {'data': {'type': 'bundleIds', 'id': bid}},
            'certificates': {'data': [{'type': 'certificates', 'id': cert['id']}]},
        },
    }})['data']
    ids.update(profile=profile['id'], profileName=profile['attributes']['name'], uuid=profile['attributes']['uuid'])
    save(ids_path, json.dumps(ids).encode())
    save(os.path.join(args.out, 'profile.mobileprovision'), base64.b64decode(profile['attributes']['profileContent']))
    print(f"Sertifikat {cert['id']}, profil «{ids['profileName']}» ({ids['uuid']})")


def cleanup(args):
    if not os.path.exists(args.ids):
        print("Tozalanadigan narsa yo'q")
        return
    with open(args.ids, encoding='utf-8') as f:
        ids = json.load(f)
    if ids.get('profile'):
        call('DELETE', f"/profiles/{ids['profile']}")
        print("Profil o'chirildi")
    if ids.get('certificate'):
        call('DELETE', f"/certificates/{ids['certificate']}")
        print('Sertifikat bekor qilindi')


def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest='cmd', required=True)
    r = sub.add_parser('register')
    r.add_argument('--bundle', required=True)
    r.add_argument('--name', default='Germaniya Live')
    c = sub.add_parser('create')
    c.add_argument('--bundle', required=True)
    c.add_argument('--name', default='Germaniya Live')
    c.add_argument('--out', required=True)
    d = sub.add_parser('cleanup')
    d.add_argument('--ids', required=True)
    args = parser.parse_args()
    if args.cmd == 'register':
        register(args)
    elif args.cmd == 'create':
        create(args)
    else:
        cleanup(args)


if __name__ == '__main__':
    main()
