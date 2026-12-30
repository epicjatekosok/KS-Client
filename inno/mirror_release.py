"""Mirror a published KS Client release with its verified assets and a documentation tag."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from time import time_ns

PRIMARY = 'epicjatekosok/KS-Client-Updates'
MIRROR = 'epicjatekosok/KS-Client'
REQUIRED = {'LICENSE', 'LICENSE.MIT', 'THIRD_PARTY_NOTICES.md', 'SHA256SUMS.txt',
            'RELEASE-MANIFEST.json', 'SIGNING-STATUS.txt'}


def gh(*args, data=None):
    return subprocess.check_output(
        ['gh', *args], input=None if data is None else json.dumps(data).encode('utf-8')
    ).decode('utf-8').strip()


def api(endpoint, data=None, method=None):
    if data is None:
        separator = '&' if '?' in endpoint else '?'
        endpoint += f'{separator}ks_check={time_ns()}'
    args = ['api', endpoint]
    if method:
        args += ['--method', method]
    if data is not None:
        args += ['--input', '-']
    return json.loads(gh(*args, data=data))


def mirror(tag):
    release = api(f'repos/{PRIMARY}/releases/tags/{tag}')
    assets = {asset['name']: asset for asset in release['assets']}
    required = REQUIRED | {f'KS-Client-{tag[1:]}-Setup.exe'}
    if tag == 'v1.1.12':
        required.update('KS-Client-1.1.12-Experimental-' + suffix for suffix in
                        ('Linux-x64.deb', 'Linux-arm64.deb', 'macOS-Apple-Silicon.dmg', 'macOS-Intel.dmg'))
    if release['draft'] or release['prerelease'] or not required <= assets.keys():
        raise SystemExit('Expected a complete published stable release.')
    notes = release['body'].replace('\r\n', '\n').rstrip()
    release_assets = f'https://github.com/{PRIMARY}/releases/download/{tag}'
    legacy_documents = f'https://github.com/{PRIMARY}/blob/main'
    legacy = tuple(map(int, tag[1:].split('.'))) < (1, 1, 11)
    if legacy and not all(f'{release_assets}/{name})' in notes or f'{legacy_documents}/{name})' in notes
                          for name in ('LICENSE', 'THIRD_PARTY_NOTICES.md')):
        raise SystemExit('The primary release must include its license links.')
    archive_note = (
        '\n\nThe tag archive contains release documentation. Download the installer from Assets. '
        f'[Primary release]({release["html_url"]})\n'
    )
    if legacy:
        notes += archive_note
    else:
        heading = '' if tag == 'v1.1.11' else f'## KS Client {tag[1:]}\n\n'
        changes = notes.removeprefix(heading)
        if not notes.startswith(heading) or not changes or not all(line.startswith('- ') for line in changes.splitlines()):
            raise SystemExit('Expected the release version and a plain list of changes.')

    with TemporaryDirectory(prefix='ks-release-') as tmp:
        folder = Path(tmp)
        gh('release', 'download', tag, '-R', PRIMARY, '--dir', tmp)
        for name, asset in assets.items():
            path = folder / name
            with path.open('rb') as stream:
                digest = hashlib.file_digest(stream, 'sha256').hexdigest()
            if path.stat().st_size != asset['size'] or asset['digest'] != f'sha256:{digest}':
                raise SystemExit(f'Asset verification failed: {name}')

        refs = api(f'repos/{MIRROR}/git/matching-refs/tags/{tag}')
        ref = next((entry for entry in refs if entry['ref'] == f'refs/tags/{tag}'), None)
        documentation = f'# KS Client {tag[1:]}\n\n{notes if legacy else changes}'
        if not legacy:
            documentation += '\n\n[License and EULA](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)' + archive_note
        if ref is None:
            # Give GitHub-generated archives a documentation snapshot without
            # tagging the older source branch as the current installer source.
            documents = {'README.md': documentation}
            for name in ('LICENSE', 'LICENSE.MIT', 'THIRD_PARTY_NOTICES.md'):
                documents[name] = (folder / name).read_bytes().decode('utf-8')
            tree = api(f'repos/{MIRROR}/git/trees', {'tree': [
                {'path': name, 'mode': '100644', 'type': 'blob', 'content': content}
                for name, content in documents.items()
            ]})
            commit = api(f'repos/{MIRROR}/git/commits', {
                'message': f'Document the KS Client {tag[1:]} binary release',
                'tree': tree['sha'], 'parents': []
            })
            api(f'repos/{MIRROR}/git/refs', {'ref': f'refs/tags/{tag}', 'sha': commit['sha']})
        else:
            body = gh('api', f'repos/{MIRROR}/contents/README.md?ref={tag}',
                      '-H', 'Accept: application/vnd.github.raw+json')
            if body != documentation.strip():
                raise SystemExit(f'{tag} already points to a different snapshot.')

        # The authenticated listing includes drafts, allowing interrupted uploads to resume.
        listing = gh('api', '--paginate', '--slurp', f'repos/{MIRROR}/releases?per_page=100')
        existing = next((item for page in json.loads(listing) for item in page
                         if item['tag_name'] == tag), None)
        if existing is None:
            # The releases list can lag behind a successful draft creation.
            # Use GitHub's response for this exact tag instead of the first page.
            existing = api(f'repos/{MIRROR}/releases', {
                'tag_name': tag, 'name': release['name'], 'body': notes, 'draft': True
            })
        if existing['body'].replace('\r\n', '\n').strip() != notes.strip() or existing['prerelease']:
            raise SystemExit(f'{tag} already has a different release description or channel.')

        def matches(asset):
            source = assets.get(asset['name'])
            return (source and asset['state'] == 'uploaded' and
                    asset['digest'] == source['digest'] and asset['size'] == source['size'])

        if not all(matches(asset) for asset in existing['assets']):
            raise SystemExit(f'{tag} already has different assets. Review the mirror in GitHub.')
        uploaded = {asset['name'] for asset in existing['assets']}
        missing = [str(folder / name) for name in assets.keys() - uploaded]
        if missing:
            if not existing['draft']:
                raise SystemExit(f'The public mirror of {tag} has missing assets.')
            gh('release', 'upload', tag, *sorted(missing), '-R', MIRROR)
        endpoint = f'repos/{MIRROR}/releases/{existing["id"]}'
        verified = api(endpoint)
        if ({asset['name'] for asset in verified['assets']} != assets.keys() or
                not all(matches(asset) for asset in verified['assets'])):
            raise SystemExit('Mirror assets do not match the primary release.')
        if verified['draft']:
            latest = api(f'repos/{PRIMARY}/releases/latest')['tag_name'] == tag
            verified = api(endpoint, {'draft': False, 'make_latest': str(latest).lower()}, 'PATCH')
        print(verified['html_url'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('tag')
    args = parser.parse_args()
    if not re.fullmatch(r'v\d+\.\d+\.\d+', args.tag):
        parser.error('use a stable tag such as v1.1.6')
    mirror(args.tag)
