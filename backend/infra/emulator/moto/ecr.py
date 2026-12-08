"""Puts the ECR of the Moto server on the registry of the emulator stack, its data plane.

Moto 5.2 implements the ECR API but holds no image a client pushes: it names every repository and the registry of
`GetAuthorizationToken` under dkr.ecr.amazonaws.com, which nothing in the emulator serves, and knows only the images
put through its API. In the emulator the `ecr` registry is the data plane. Every repository and the registry endpoint
answer at it (EMULATOR_ECR_HOST, the address the engines of the host reach it at), the images of a repository are read
from it (EMULATOR_ECR_URL, its address on the emulator network) before Moto lists, describes or reads them, and an
image or a repository deleted through ECR is deleted from it, as ECR stores and deletes the images it is pushed.
"""

import hashlib
import json
import os
import urllib.error
import urllib.request


class EmulatorRegistry:
    """Reads and deletes the images of a repository in the registry of the emulator, over the registry HTTP API."""

    ACCEPT = ", ".join(
        (
            "application/vnd.oci.image.index.v1+json",
            "application/vnd.oci.image.manifest.v1+json",
            "application/vnd.docker.distribution.manifest.list.v2+json",
            "application/vnd.docker.distribution.manifest.v2+json",
        )
    )

    def __init__(self, url, opener=urllib.request.urlopen):
        """Takes the address of the registry and a function that opens a request."""
        self.url = url.rstrip("/")
        self.opener = opener

    def request(self, method, path, accept=None):
        """Sends a request to the registry and returns its body and headers, or None when the registry has no such thing."""
        headers = {"Accept": accept} if accept else {}
        try:
            with self.opener(urllib.request.Request(f"{self.url}{path}", method=method, headers=headers)) as response:
                return response.read(), dict(response.headers)
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
            raise

    def tags(self, repository):
        """Returns the tags of a repository, none when the registry does not hold it."""
        answer = self.request("GET", f"/v2/{repository}/tags/list")
        return (json.loads(answer[0]).get("tags") or []) if answer else []

    def manifest(self, repository, reference):
        """Returns the manifest of a tag or digest: its text, media type and digest."""
        body, headers = self.request("GET", f"/v2/{repository}/manifests/{reference}", self.ACCEPT)
        text = body.decode("utf-8")
        media_type = json.loads(text).get("mediaType") or headers.get("Content-Type")
        return text, media_type, f"sha256:{hashlib.sha256(body).hexdigest()}"

    def delete(self, repository, digest):
        """Deletes a manifest by digest, and does nothing when the registry does not hold it."""
        self.request("DELETE", f"/v2/{repository}/manifests/{digest}")


class EcrOnEmulatorRegistry:
    """Patches the Moto ECR so its repositories, registry endpoint and images are those of the emulator registry."""

    @staticmethod
    def sync(backend, registry, name):
        """Puts into Moto every tag the registry holds for a repository that Moto does not hold yet."""
        from moto.ecr.exceptions import ImageAlreadyExistsException

        repository = backend.repositories.get(name)
        if repository is None:
            return
        held = {(tag, image.get_image_digest()) for image in repository.images for tag in image.image_tags}
        for tag in registry.tags(name):
            manifest, media_type, digest = registry.manifest(name, tag)
            if (tag, digest) in held:
                continue
            try:
                backend.put_image(name, manifest, tag, media_type, digest)
            except ImageAlreadyExistsException:
                pass

    @staticmethod
    def install(environ=os.environ, opener=urllib.request.urlopen):
        """Wraps the Moto ECR repository and the operations that read, delete and authorize images."""
        from moto.ecr import models
        from moto.ecr.responses import ECRResponse

        host = environ.get("EMULATOR_ECR_HOST", "localhost:15000")
        registry = EmulatorRegistry(environ.get("EMULATOR_ECR_URL", "http://ecr:5000"), opener)
        ops = EcrOnEmulatorRegistry

        original_repository = models.Repository.__init__

        def construct_repository(repository, *args, **kwargs):
            original_repository(repository, *args, **kwargs)
            repository.uri = f"{host}/{repository.name}"

        models.Repository.__init__ = construct_repository

        for name in ("list_images", "describe_images", "batch_get_image"):
            original = getattr(ECRResponse, name)

            def synced(response, original=original):
                ops.sync(response.ecr_backend, registry, response._get_param("repositoryName"))
                return original(response)

            setattr(ECRResponse, name, synced)

        original_token = ECRResponse.get_authorization_token

        def get_authorization_token(response):
            result = original_token(response)
            for data in result.result["authorizationData"]:
                data["proxyEndpoint"] = f"http://{host}"
            return result

        original_delete_images = ECRResponse.batch_delete_image

        def batch_delete_image(response):
            name = response._get_param("repositoryName")
            ops.sync(response.ecr_backend, registry, name)
            repository = response.ecr_backend.repositories.get(name)
            before = {image.get_image_digest() for image in repository.images} if repository else set()
            result = original_delete_images(response)
            after = {image.get_image_digest() for image in repository.images} if repository else set()
            for digest in before - after:
                registry.delete(name, digest)
            return result

        original_delete_repository = ECRResponse.delete_repository

        def delete_repository(response):
            name = response._get_param("repositoryName")
            result = original_delete_repository(response)
            for tag in registry.tags(name):
                registry.delete(name, registry.manifest(name, tag)[2])
            return result

        ECRResponse.get_authorization_token = get_authorization_token
        ECRResponse.batch_delete_image = batch_delete_image
        ECRResponse.delete_repository = delete_repository
